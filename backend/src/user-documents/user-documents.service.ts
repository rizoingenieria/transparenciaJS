import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateUserDocumentDto, UpdateUserDocumentStatusDto } from './dto/create-user-document.dto';
import { AiService } from 'src/ai/ai.service';

@Injectable()
export class UserDocumentsService {
  constructor(private prisma: PrismaService, private aiService: AiService) {}

  // Obtener todos los descendientes de un profile (recursivo)
  private async getDescendantIds(profileId: string): Promise<string[]> {
    const descendants: string[] = [];
    
    const children = await this.prisma.profile.findMany({
      where: { parentId: profileId },
      select: { id: true },
    });

    for (const child of children) {
      descendants.push(child.id);
      const childDescendants = await this.getDescendantIds(child.id);
      descendants.push(...childDescendants);
    }

    return descendants;
  }

  // Obtener todos los profileIds efectivos (asignados + sus descendientes)
  private async getEffectiveProfileIds(userId: string): Promise<string[]> {
    const userProfiles = await this.prisma.userProfile.findMany({
      where: { userId },
      select: { profileId: true },
    });

    const effectiveIds = new Set<string>();

    for (const up of userProfiles) {
      effectiveIds.add(up.profileId);
      const descendants = await this.getDescendantIds(up.profileId);
      descendants.forEach((id) => effectiveIds.add(id));
    }

    return Array.from(effectiveIds);
  }

  // Alias para el controller
  async getMyChecklist(userId: string, period?: string) {
    return this.getChecklist(userId, period);
  }

  async getChecklist(userId: string, period?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profiles: { include: { profile: true } },
        userDocuments: period
          ? { where: { OR: [{ period: null }, { period }] } }
          : true,
      },
    });

    if (!user) throw new NotFoundException('Usuario no encontrado');

    // Obtener todos los profiles efectivos (asignados + descendientes)
    const effectiveProfileIds = await this.getEffectiveProfileIds(userId);

    if (effectiveProfileIds.length === 0) {
      return {
        profile: null,
        stages: [],
        checklist: [],
      };
    }

    // Obtener todos los DocumentTypes de esos profiles
    const documentTypes = await this.prisma.documentType.findMany({
      where: { profileId: { in: effectiveProfileIds } },
      include: {
        profile: true,
      },
      orderBy: [{ profile: { name: 'asc' } }, { order: 'asc' }],
    });

    // Construir el checklist
    const checklist = documentTypes.map((dt) => {
      const userDoc = user.userDocuments.find(
        (ud) => ud.documentTypeId === dt.id,
      );

      const isExpired =
        dt.hasExpiration &&
        userDoc?.uploadedAt &&
        dt.expirationDays &&
        new Date().getTime() - new Date(userDoc.uploadedAt).getTime() >
          dt.expirationDays * 24 * 60 * 60 * 1000;

      const canUpload =
        !userDoc ||
        userDoc.status === 'REJECTED' ||
        userDoc.status === 'REQUIRES_REUPLOAD' ||
        isExpired;

      return {
        documentTypeId: dt.id,
        name: dt.name,
        description: dt.description,
        isRequired: dt.isRequired,
        isPublic: dt.isPublic,
        hasExpiration: dt.hasExpiration,
        expirationDays: dt.expirationDays,
        profileId: dt.profileId,
        profileName: dt.profile.name,
        periodicity: (dt as any).periodicity || 'TRIMESTRAL',
        stage: effectiveProfileIds.indexOf(dt.profileId) + 1,
        uploaded: !!userDoc,
        status: userDoc?.status || 'PENDING',
        fileUrl: userDoc?.fileUrl,
        uploadedAt: userDoc?.uploadedAt,
        rejectionReason: userDoc?.rejectionReason,
        notes: userDoc?.notes,
        verifiedAt: userDoc?.verifiedAt,
        period: userDoc?.period,
        userDocumentId: userDoc?.id,
        isExpired: !!isExpired,
        expiresAt:
          userDoc?.uploadedAt && dt.expirationDays
            ? new Date(
                new Date(userDoc.uploadedAt).getTime() +
                  dt.expirationDays * 24 * 60 * 60 * 1000,
              )
            : null,
        canUpload,
      };
    });

    // Agrupar stages
    const stagesMap = new Map<number, { stage: number; profileName: string; profileId: string }>();
    checklist.forEach((item) => {
      if (!stagesMap.has(item.stage)) {
        stagesMap.set(item.stage, {
          stage: item.stage,
          profileName: item.profileName,
          profileId: item.profileId,
        });
      }
    });

    // Nombre del conjunto de profiles asignados
    const assignedProfileNames = user.profiles.map((p) => p.profile.name).join(', ');

    return {
      profile: { name: assignedProfileNames || 'Sin asignación' },
      stages: Array.from(stagesMap.values()).sort((a, b) => a.stage - b.stage),
      checklist,
    };
  }

  async getUserDocuments(userId: string, period?: string) {
    return this.getChecklist(userId, period);
  }

  async upload(userId: string, dto: CreateUserDocumentDto) {
    const { documentTypeId, fileUrl, period } = dto;

    // Verificar que el documentType existe
    const docType = await this.prisma.documentType.findUnique({
      where: { id: documentTypeId },
    });

    if (!docType) {
      throw new NotFoundException('Tipo de documento no encontrado');
    }

    // Verificar si ya existe un documento para este usuario/tipo/periodo
    const existing = await this.prisma.userDocument.findFirst({
      where: {
        userId,
        documentTypeId,
        period: period || null,
      },
    });

    if (existing) {
      // Actualizar el existente
      return this.prisma.userDocument.update({
        where: { id: existing.id },
        data: {
          fileUrl,
          status: 'UPLOADED',
          uploadedAt: new Date(),
          rejectionReason: null,
          notes: null,
          verifiedAt: null,
        },
      });
    }

    // Crear nuevo
    return this.prisma.userDocument.create({
      data: {
        userId,
        documentTypeId,
        fileUrl,
        period,
        status: 'UPLOADED',
      },
    });
  }

  async updateStatus(id: string, dto: UpdateUserDocumentStatusDto) {
    // 1. Traer el documento con toda la información de la fracción
    const doc = await this.prisma.userDocument.findUnique({ 
      where: { id },
      include: {
        documentType: {
          include: { profile: true }
        }
      }
    });

    if (!doc) throw new NotFoundException('Documento no encontrado');

    const updateData: any = { status: dto.status };

    if (dto.status === 'REJECTED') {
      updateData.rejectionReason = dto.rejectionReason;
      updateData.verifiedAt = null;
    }

    if (dto.status === 'REQUIRES_REUPLOAD') {
      updateData.notes = dto.notes;
      updateData.verifiedAt = null;
    }

    // 🌟 INGESTA DE IA (METADATOS) 🌟
    if (dto.status === 'VERIFIED') {
      updateData.verifiedAt = new Date();
      updateData.rejectionReason = null;

      // Solo indexamos si es público y tiene archivo
      if (doc.documentType.isPublic && doc.fileUrl && this.aiService.isEnabled()) {
        try {
          // A. Construir el texto enriquecido SOLO con metadatos
          const docName = doc.documentType.name;
          const docDesc = doc.documentType.description || 'Sin descripción';
          const fractionName = doc.documentType.profile.name;
          const period = doc.period || 'Periodo no especificado';
          
          const textoParaIA = `Documento de Transparencia. Fracción: ${fractionName}. Tipo: ${docName}. Descripción: ${docDesc}. Periodo: ${period}.`;

          // B. Generar el Embedding
          const currentYear = new Date().getFullYear();
          const vector = await this.aiService.generateDocumentEmbedding(
            textoParaIA,
            currentYear,
            period,
            doc.documentType.profile.id // Usamos el ID o el nombre según tu preferencia
          );

          // C. Guardar en PostgreSQL usando SQL RAW
          const vectorString = `[${vector.join(',')}]`;
          
          await this.prisma.$executeRaw`
            INSERT INTO "TransparencyRecord" (id, title, content, "fractionId", period, "storagePath", embedding, "createdAt")
            VALUES (
              gen_random_uuid(), 
              ${docName}, 
              ${textoParaIA}, 
              ${fractionName}, 
              ${period},
              ${doc.fileUrl}, 
              ${vectorString}::vector, 
              NOW()
            )
          `;
          console.log(`✅ Indexado en IA (Metadatos): ${docName}`);
        } catch (error) {
          console.error('❌ Error al vectorizar metadatos:', error.message);
        }
      }
    }

    // Actualizar el estado en la tabla normal
    return this.prisma.userDocument.update({
      where: { id },
      data: updateData,
    });
  }

  // 👇 FUNCIÓN PLACEHOLDER QUE DEBERÁS IMPLEMENTAR 👇
  private async extractTextFromUrl(fileUrl: string): Promise<string> {
    // Aquí deberías descargar el archivo desde MinIO/S3 usando el fileUrl
    // y extraer su texto (usando pdf-parse si es un PDF, por ejemplo).
    // Por ahora, retorno un texto mockeado para que no falle.
    return "Contenido de prueba extraído del documento..."; 
  }

  async requestReupload(id: string, notes?: string) {
    return this.updateStatus(id, {
      status: 'REQUIRES_REUPLOAD',
      notes,
    });
  }

  async remove(id: string) {
    const doc = await this.prisma.userDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Documento no encontrado');

    return this.prisma.userDocument.delete({ where: { id } });
  }
}