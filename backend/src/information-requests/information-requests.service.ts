import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateInformationRequestDto } from './dto/create-request.dto';
import { RespondRequestDto } from './dto/respond-request.dto';
import { ExtensionRequestDto } from './dto/extension-request.dto';
import { AiService } from '../ai/ai.service';
import { Logger } from '@nestjs/common';

@Injectable()
export class InformationRequestsService {
  private readonly logger = new Logger(InformationRequestsService.name);
    constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  // ==========================================
  // CÁLCULO DE DÍAS HÁBILES (Ley 250)
  // ==========================================
  private addBusinessDays(startDate: Date, days: number): Date {
    const result = new Date(startDate);
    let addedDays = 0;

    while (addedDays < days) {
      result.setDate(result.getDate() + 1);
      const dayOfWeek = result.getDay();
      
      // 0 = Domingo, 6 = Sábado (se excluyen)
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        addedDays++;
      }
    }

    return result;
  }

  // ==========================================
  // GENERAR FOLIO ÚNICO
  // ==========================================
  private async generateFolio(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.informationRequest.count({
      where: {
        folio: {
          startsWith: `SOL-${year}-`
        }
      }
    });
    
    const sequential = String(count + 1).padStart(5, '0');
    return `SOL-${year}-${sequential}`;
  }

  // ==========================================
  // OBTENER PLAZO ESTÁNDAR (CONFIGURABLE)
  // ==========================================
  private async getStandardDeadlineDays(): Promise<number> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'standard_deadline_days' }
    });
    
    return setting ? parseInt(setting.value) : 10; // Default: 10 días hábiles
  }

  // ==========================================
  // CREAR SOLICITUD (CIUDADANO)
  // ==========================================
  async create(citizenId: string, dto: CreateInformationRequestDto) {
    const obligatedSubject = await this.prisma.user.findUnique({
      where: { id: dto.obligatedSubjectId }
    });

    if (!obligatedSubject || obligatedSubject.role !== 'OBLIGATED_SUBJECT') {
      throw new BadRequestException('El sujeto obligado no existe o no tiene el rol correcto');
    }

    const folio = await this.generateFolio();
    const deadlineDays = await this.getStandardDeadlineDays();
    const responseDeadline = this.addBusinessDays(new Date(), deadlineDays);

    let tags: string[] = [];
    try {
      tags = await this.aiService.suggestTags(dto.requestText);
    } catch (error) {
      this.logger.warn(`Auto-tagging falló para solicitud ${folio}: ${error.message}`);
    }
    return this.prisma.informationRequest.create({
      data: {
        folio,
        citizenId,
        obligatedSubjectId: dto.obligatedSubjectId,
        requestText: dto.requestText,
        responseDeadline,
        status: 'PENDING',
        tags,
      },
      include: {
        citizen: { select: { id: true, fullName: true, email: true } },
        obligatedSubject: { select: { id: true, fullName: true, email: true } }
      }
    });
  }

  // ==========================================
  // LISTAR SOLICITUDES (CON FILTROS)
  // ==========================================
  async findAll(userId: string, role: string) {
    const where: any = {};

    if (role === 'CITIZEN') {
      where.citizenId = userId;
    } else if (role === 'OBLIGATED_SUBJECT') {
      where.obligatedSubjectId = userId;
    }
    // ADMIN y OFFICIAL ven todas

    return this.prisma.informationRequest.findMany({
      where,
      include: {
        citizen: { select: { id: true, fullName: true, email: true } },
        obligatedSubject: { select: { id: true, fullName: true, email: true } },
        answeredByUser: { select: { id: true, fullName: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  // ==========================================
  // OBTENER UNA SOLICITUD
  // ==========================================
  async findOne(id: string, userId: string, role: string) {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id },
      include: {
        citizen: { select: { id: true, fullName: true, email: true } },
        obligatedSubject: { select: { id: true, fullName: true, email: true } },
        answeredByUser: { select: { id: true, fullName: true, email: true } }
      }
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (role === 'CITIZEN' && request.citizenId !== userId) {
      throw new ForbiddenException('No tienes permiso para ver esta solicitud');
    }

    if (role === 'OBLIGATED_SUBJECT' && request.obligatedSubjectId !== userId) {
      throw new ForbiddenException('No tienes permiso para ver esta solicitud');
    }

    return request;
  }

  // ==========================================
  // SOLICITAR PRÓRROGA (Artículo 143 - +5 días)
  // ==========================================
  async requestExtension(requestId: string, userId: string, dto: ExtensionRequestDto, role: string = 'OBLIGATED_SUBJECT') {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id: requestId }
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (request.obligatedSubjectId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Solo el sujeto obligado o administrador puede solicitar prórroga');
    }

    if (request.status !== 'PENDING' && request.status !== 'IN_PROGRESS') {
      throw new BadRequestException('No se puede solicitar prórroga en este estado');
    }

    if (request.extensionRequested) {
      throw new BadRequestException('Ya se solicitó una prórroga anteriormente');
    }

    if (new Date() >= request.responseDeadline) {
      throw new BadRequestException('El plazo ya venció, no se puede solicitar prórroga');
    }

    const extensionDeadline = this.addBusinessDays(request.responseDeadline, 5);

    return this.prisma.informationRequest.update({
      where: { id: requestId },
      data: {
        status: 'EXTENDED',
        extensionRequested: true,
        extensionJustification: dto.justification,
        extensionDeadline
      }
    });
  }

  // ==========================================
  // SOLICITAR ACLARACIÓN (3 días hábiles)
  // ==========================================
  async requestClarification(requestId: string, userId: string, clarificationText: string, role: string = 'OBLIGATED_SUBJECT') {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id: requestId }
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (request.obligatedSubjectId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Solo el sujeto obligado o administrador puede solicitar aclaración');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('No se puede solicitar aclaración en este estado');
    }

    const clarificationDeadline = this.addBusinessDays(new Date(), 3);

    return this.prisma.informationRequest.update({
      where: { id: requestId },
      data: {
        status: 'CLARIFICATION_REQUESTED',
        clarificationRequested: true,
        clarificationText,
        clarificationDeadline
      }
    });
  }

  // ==========================================
  // RESPONDER SOLICITUD
  // ==========================================
  async respond(requestId: string, userId: string, dto: RespondRequestDto, role: string = 'OBLIGATED_SUBJECT') {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id: requestId }
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (request.obligatedSubjectId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Solo el sujeto obligado o administrador puede responder');
    }

    if (['ANSWERED', 'ANSWERED_LATE', 'EXPIRED'].includes(request.status)) {
      throw new BadRequestException('Esta solicitud ya fue atendida');
    }

    if (dto.responseFileUrl) {
      const prohibitedExtensions = ['.exe', '.com', '.dll', '.vb', '.scr', '.air', '.bat', '.bin', '.apk', '.app', '.cgi', '.pif', '.cmd', '.wsf', '.ipa', '.gadget'];
      const hasProhibited = prohibitedExtensions.some(ext => dto.responseFileUrl!.toLowerCase().endsWith(ext));
      
      if (hasProhibited) {
        throw new BadRequestException('Tipo de archivo no permitido por seguridad');
      }
    }

    const now = new Date();
    const deadline = request.extensionRequested && request.extensionDeadline 
      ? request.extensionDeadline 
      : request.responseDeadline;

    const status = now <= deadline ? 'ANSWERED' : 'ANSWERED_LATE';
    
    return this.prisma.informationRequest.update({
      where: { id: requestId },
      data: {
        status,
        responseText: dto.responseText,
        responseFileUrl: dto.responseFileUrl,
        answeredAt: now,
        answeredBy: userId
      },
      include: {
        citizen: { select: { id: true, fullName: true, email: true } },
        obligatedSubject: { select: { id: true, fullName: true, email: true } }
      }
    });
  }

  // ==========================================
  // MARCAR COMO VENCIDA (CRON JOB)
  // ==========================================
  async markExpired() {
    const now = new Date();

    const expiredRequests = await this.prisma.informationRequest.findMany({
      where: {
        status: { in: ['PENDING', 'IN_PROGRESS', 'EXTENDED', 'CLARIFICATION_REQUESTED'] },
        OR: [
          { responseDeadline: { lt: now }, extensionRequested: false },
          { extensionDeadline: { lt: now }, extensionRequested: true }
        ]
      }
    });

    for (const request of expiredRequests) {
      await this.prisma.informationRequest.update({
        where: { id: request.id },
        data: { status: 'EXPIRED' }
      });
    }

    return { expired: expiredRequests.length };
  }

  // ==========================================
  // ESTADÍSTICAS (PARA DASHBOARD)
  // ==========================================
  async getStats(userId?: string, role?: string) {
    const where: any = {};

    if (role === 'OBLIGATED_SUBJECT') {
      where.obligatedSubjectId = userId;
    }

    const [
      total,
      pending,
      inProgress,
      answered,
      answeredLate,
      expired,
      extended
    ] = await Promise.all([
      this.prisma.informationRequest.count({ where }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'PENDING' } }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'IN_PROGRESS' } }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'ANSWERED' } }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'ANSWERED_LATE' } }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'EXPIRED' } }),
      this.prisma.informationRequest.count({ where: { ...where, status: 'EXTENDED' } })
    ]);

    const complianceRate = total > 0 ? ((answered / total) * 100).toFixed(2) : '0.00';
    const lateRate = total > 0 ? ((answeredLate / total) * 100).toFixed(2) : '0.00';
    const expiredRate = total > 0 ? ((expired / total) * 100).toFixed(2) : '0.00';

    return {
      total,
      pending,
      inProgress,
      answered,
      answeredLate,
      expired,
      extended,
      complianceRate: parseFloat(complianceRate),
      lateRate: parseFloat(lateRate),
      expiredRate: parseFloat(expiredRate)
    };
  }

  // ==========================================
  // RANKING DE SUJETOS OBLIGADOS (ADMIN)
  // ==========================================
  async getComplianceRanking() {
    const subjects = await this.prisma.user.findMany({
      where: { role: 'OBLIGATED_SUBJECT' },
      include: {
        obligatedRequests: true
      }
    });

    const ranking = subjects.map(subject => {
      const requests = subject.obligatedRequests;
      const total = requests.length;
      const answered = requests.filter(r => r.status === 'ANSWERED').length;
      const answeredLate = requests.filter(r => r.status === 'ANSWERED_LATE').length;
      const expired = requests.filter(r => r.status === 'EXPIRED').length;
      const pending = requests.filter(r => ['PENDING', 'IN_PROGRESS', 'EXTENDED'].includes(r.status)).length;

      const complianceRate = total > 0 ? ((answered / total) * 100).toFixed(2) : '0.00';

      return {
        subjectId: subject.id,
        subjectName: subject.fullName,
        total,
        answered,
        answeredLate,
        expired,
        pending,
        complianceRate: parseFloat(complianceRate)
      };
    }).sort((a, b) => b.complianceRate - a.complianceRate);

    return ranking;
  }

  async respondToClarification(id: string, clarificationResponse: string) {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id }
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (request.status !== 'CLARIFICATION_REQUESTED') {
      throw new BadRequestException('Esta solicitud no requiere aclaración');
    }

    return this.prisma.informationRequest.update({
      where: { id },
      data: {
        clarificationResponse,
        status: 'IN_PROGRESS'
      },
      include: {
        citizen: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        },
        obligatedSubject: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        }
      }
    });
  }

  // ==========================================
  // EDITAR TAGS MANUALMENTE (ADMIN)
  // ==========================================
  async updateTags(id: string, tags: string[]) {
    const request = await this.prisma.informationRequest.findUnique({
      where: { id },
    });

    if (!request) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    return this.prisma.informationRequest.update({
      where: { id },
      data: { tags },
      include: {
        citizen: { select: { id: true, fullName: true, email: true } },
        obligatedSubject: { select: { id: true, fullName: true, email: true } },
      },
    });
  }
  
}