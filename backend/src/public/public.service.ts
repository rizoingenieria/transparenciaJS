import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AiService } from '../ai/ai.service';
import { Logger } from '@nestjs/common';

@Injectable()
export class PublicService {
  private readonly logger = new Logger(PublicService.name);
  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  async getTransparencyData(filters: {
    period?: string;
    profileId?: string;
    subjectId?: string;
  }) {
    const whereClause: any = {
      status: 'VERIFIED',
      documentType: {
        isPublic: true,
      },
      user: { role: { not: 'CITIZEN' } },
    };

    if (filters.period) {
      whereClause.period = filters.period;
    }

    if (filters.subjectId) {
      whereClause.userId = filters.subjectId;
    }

    if (filters.profileId) {
      whereClause.documentType = {
        ...whereClause.documentType,
        profileId: filters.profileId,
      };
    }

    const documents = await this.prisma.userDocument.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            documentUrl: true,
            profiles: {
              include: {
                profile: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        documentType: {
          select: {
            id: true,
            name: true,
            description: true,
            profile: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        { user: { fullName: 'asc' } },
        { verifiedAt: 'desc' },
      ],
    });

    // Agrupar por sujeto obligado
    const groupedBySubject = new Map<string, any>();

    for (const doc of documents) {
      const subjectId = doc.user.id;

      if (!groupedBySubject.has(subjectId)) {
        const fractionNames = doc.user.profiles
          .map((p: any) => p.profile.name)
          .join(', ');

        groupedBySubject.set(subjectId, {
          subject: {
            id: doc.user.id,
            name: doc.user.fullName,
            subjectPhoto: doc.user.documentUrl,
            fractionNames,
            fractions: doc.user.profiles.map((p: any) => p.profile),
          },
          documents: [],
        });
      }

      groupedBySubject.get(subjectId).documents.push({
        id: doc.id,
        fileUrl: doc.fileUrl,
        period: doc.period,
        verifiedAt: doc.verifiedAt,
        documentType: {
          id: doc.documentType.id,
          name: doc.documentType.name,
          description: doc.documentType.description,
          profile: doc.documentType.profile,
        },
      });
    }

    return Array.from(groupedBySubject.values());
  }

  async getStats() {
    const roleFilter = { user: { role: 'OBLIGATED_SUBJECT' as const } };

    const subjectsWithDocs = await this.prisma.userDocument.findMany({
      where: {
        status: 'VERIFIED',
        documentType: {
          isPublic: true,
        },
        ...roleFilter,                    // ← NUEVO
      },
      select: {
        userId: true,
      },
      distinct: ['userId'],
    });

    const totalDocuments = await this.prisma.userDocument.count({
      where: {
        status: 'VERIFIED',
        documentType: {
          isPublic: true,
        },
        ...roleFilter,                    // ← NUEVO
      },
    });

    const fractionsWithDocs = await this.prisma.documentType.findMany({
      where: {
        isPublic: true,
        userDocuments: {
          some: {
            status: 'VERIFIED',
            ...roleFilter,                    // ← NUEVO
          },
        },
      },
      select: {
        profileId: true,
      },
      distinct: ['profileId'],
    });

    return {
      totalSubjects: subjectsWithDocs.length,
      totalDocuments,
      totalFractions: fractionsWithDocs.length,
    };
  }

  async getAvailablePeriods(): Promise<string[]> {
    const periods = await this.prisma.userDocument.findMany({
      where: {
        status: 'VERIFIED',
        documentType: {
          isPublic: true,
        },
        user: { role: 'OBLIGATED_SUBJECT' },  // ← NUEVO
        period: {
          not: null,
        },
      },
      select: { period: true, },
      distinct: ['period'],
      orderBy: { period: 'desc', },
    });

    return periods
      .map((p: { period: string | null }) => p.period)
      .filter((p: string | null): p is string => p !== null);
  }

  async getObligatedSubjects() {
    const subjects = await this.prisma.user.findMany({
      where: {
        role: 'OBLIGATED_SUBJECT',
        isActive: true,  // 👈 Solo filtrar por rol y activo
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        documentUrl: true,
      },
      orderBy: {
        fullName: 'asc',
      },
    });

    return subjects;
  }

  async getFractions() {
    const fractions = await this.prisma.profile.findMany({
      where: {
        documentTypes: {
          some: {
            isPublic: true,
            userDocuments: {
              some: {
                status: 'VERIFIED',
              },
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return fractions;
  }

  async chatSearch(query: string) {
    if (!query || query.trim().length < 4) {
      const aiEnabled = this.aiService.isEnabled();
      if (!aiEnabled) {
        return { message: 'El servicio de búsqueda con IA está temporalmente desactivado.', tags: [], results: [] };
      }
      return { message: 'Por favor, sé un poco más específico.', tags: [], results: [] };
    }

    try {
      // 1. Convertir la pregunta en números (vector)
      const queryVector = await this.aiService.generateQueryEmbedding(query);
      
      // pgvector requiere que el array se formatee como string: '[0.1, 0.2, ...]'
      const vectorString = `[${queryVector.join(',')}]`;

      // 2. BÚSQUEDA VECTORIAL (La verdadera magia)
      // El operador <=> calcula la distancia del coseno. Menor distancia = mayor similitud.
      const records = await this.prisma.$queryRaw<any[]>`
        SELECT 
          id, 
          title, 
          "fractionId", 
          period,
          "storagePath",
          1 - (embedding <=> ${vectorString}::vector) as similarity
        FROM "TransparencyRecord"
        WHERE 1 - (embedding <=> ${vectorString}::vector) > 0.40 -- Umbral de similitud (Ajusta este número)
        ORDER BY embedding <=> ${vectorString}::vector
        LIMIT 5;
      `;

      if (!records || records.length === 0) {
        const noResultMsg = 'No encontré documentos con ese significado exacto en los registros.';
        await this.logChat(query, noResultMsg, null);
        return { message: noResultMsg, tags: [], results: [] };
      }

      // 3. Mapear los resultados para que el Frontend (Angular) los entienda
      const results = records.map((record) => ({
        id: record.id,
        title: record.title,
        fraction: record.fractionId,
        period: record.period || '',
        fileUrl: record.storagePath,
        matchScore: parseFloat(record.similarity) || 0,
      }));

      const message = `¡Listo! Encontré ${results.length} documento(s) relacionados con el contexto de tu búsqueda.`;
      
      // Opcional: Extraer tags solo para la UI, ya no para buscar
      const tags = await this.aiService.suggestTags(query).catch(() => []);

      await this.logChat(query, message, results);

      return { message, tags, results };

    } catch (error) {
      this.logger.error(`Error en búsqueda vectorial: ${error.message}`);
      return { 
        message: 'Ocurrió un error al analizar tu consulta con IA. Intenta de nuevo.', 
        tags: [], 
        results: [] 
      };
    }
  }

  private async logChat(query: string, response: string, results: any) {
    try {
      await this.prisma.chatAudit.create({
        data: {
          query,
          response: results
            ? `${response} [${results.length} resultados]`
            : response,
        },
      });
    } catch (error) {
      this.logger.warn(`ChatAudit log failed: ${error.message}`);
    }
  }

  async getExplorerData(year?: string) {
    // IDs de los 3 capítulos
    const chapterIds = [
      '019cd669-698c-7505-8669-4684e002e3a0', // OBLIGACIONES COMUNES
      '019cd889-618e-78f1-b1b5-755028a16fad', // OBLIGACIONES ESPECÍFICAS
      '019cd8d7-1768-7e7a-b76b-506ab078999d', // TRANSPARENCIA PROACTIVA
    ];

    // 1. Traer capítulos
    const chapters = await this.prisma.profile.findMany({
      where: { id: { in: chapterIds } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });

    // 2. Traer fracciones (hijos de los capítulos) con sus documentTypes y documentos verificados
    const fractions = await this.prisma.profile.findMany({
      where: {
        parentId: { in: chapterIds },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        parentId: true,
        documentTypes: {
          where: { isPublic: true },
          select: {
            id: true,
            name: true,
            periodicity: true,
            userDocuments: {
              where: { status: 'VERIFIED' },
              select: {
                id: true,
                fileUrl: true,
                period: true,
                verifiedAt: true,
              },
            },
          },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // 3. Obtener años disponibles
    const allPeriods = fractions.flatMap(f =>
      f.documentTypes.flatMap(dt =>
        dt.userDocuments.map(ud => ud.period).filter(Boolean)
      )
    );
    const availableYears = [...new Set(
      allPeriods.map(p => p!.split('-')[0]).filter(y => /^\d{4}$/.test(y))
    )].sort().reverse();

    // 4. Armar respuesta agrupada
    const result = chapters.map(chapter => {
      const chapterFractions = fractions
        .filter(f => f.parentId === chapter.id)
        .map(fraction => {
          // Determinar periodicidad dominante de la fracción
          const periodicities = fraction.documentTypes.map(dt => dt.periodicity);
          const periodicity = periodicities.includes('MENSUAL') ? 'MENSUAL'
            : periodicities.includes('ANUAL') ? 'ANUAL'
            : 'TRIMESTRAL';

          // Agrupar documentos por año y periodo
          const years: Record<string, Record<string, any>> = {};
          const targetYears = year ? [year] : availableYears;

          for (const y of targetYears) {
            years[y] = {};
            const slots = periodicity === 'MENSUAL'
              ? ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
              : periodicity === 'ANUAL'
              ? ['ANUAL']
              : ['T1', 'T2', 'T3', 'T4'];

            for (const slot of slots) {
              const periodKey = `${y}-${slot}`;
              const doc = fraction.documentTypes
                .flatMap(dt => dt.userDocuments)
                .find(ud => ud.period === periodKey);

              years[y][slot] = doc
                ? { available: true, fileUrl: doc.fileUrl, docId: doc.id }
                : { available: false };
            }
          }

          return {
            fraction: { id: fraction.id, name: fraction.name },
            periodicity,
            years,
          };
        });

      return {
        chapter: { id: chapter.id, name: chapter.name },
        fractions: chapterFractions,
      };
    });

    return { data: result, availableYears };
  }


}