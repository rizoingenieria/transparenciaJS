import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AiService } from '../ai/ai.service';
import { Logger } from '@nestjs/common';

@Injectable()
export class ProfilesService {
  private readonly logger = new Logger(ProfilesService.name);
  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  async create(data: any) {
    let tags: string[] = [];
    if (this.aiService.isEnabled()) {
      try {
        const text = data.description
          ? `${data.name}: ${data.description}`
          : data.name;
        tags = await this.aiService.suggestTags(text);
      } catch (error) {
        this.logger.warn(`Auto-tagging falló para fracción "${data.name}": ${error.message}`);
      }
    }

    return this.prisma.profile.create({
      data: {
        name: data.name,
        description: data.description,
        parentId: data.parentId || null,
        isActive: data.isActive ?? true,
        tags,
      },
    });
  }

  findAll() {
    return this.prisma.profile.findMany({
      include: {
        parent: true,
        documentTypes: {
          orderBy: { order: 'asc' },
        },
        _count: {
          select: {
            users: true,
            children: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findOne(id: string) {
    return this.prisma.profile.findUnique({
      where: { id },
      include: {
        parent: true,
        documentTypes: true,
        children: true,
      },
    });
  }

  async update(id: string, data: any) {
    let tags: string[] | undefined;
    if (this.aiService.isEnabled()) {
      try {
        const text = data.description
          ? `${data.name}: ${data.description}`
          : data.name;
        tags = await this.aiService.suggestTags(text);
      } catch (error) {
        this.logger.warn(`Auto-tagging falló al actualizar fracción "${data.name}": ${error.message}`);
      }
    }

    return this.prisma.profile.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        parentId: data.parentId || null,
        isActive: data.isActive,
        ...(tags && { tags }),
      },
    });
  }

  remove(id: string) {
    return this.prisma.profile.delete({ where: { id } });
  }

  // Document Types
  async addDocumentType(profileId: string, data: any) {
    let tags: string[] = [];
    if (this.aiService.isEnabled()) {
      try {
        const text = data.description
          ? `${data.name}: ${data.description}`
          : data.name;
        tags = await this.aiService.suggestTags(text);
      } catch (error) {
        this.logger.warn(`Auto-tagging falló para obligación "${data.name}": ${error.message}`);
      }
    }

    return this.prisma.documentType.create({
      data: {
        name: data.name,
        description: data.description,
        isRequired: data.isRequired ?? true,
        isPublic: data.isPublic ?? true,
        hasExpiration: data.hasExpiration ?? false,
        expirationDays: data.expirationDays,
        order: data.order ?? 0,
        periodicity: data.periodicity ?? 'TRIMESTRAL',
        profileId,
        tags,
      },
    });
  }

  async updateDocumentType(docTypeId: string, data: any) {
    let tags: string[] | undefined;
    if (this.aiService.isEnabled() && data.name) {
      try {
        const text = data.description
          ? `${data.name}: ${data.description}`
          : data.name;
        tags = await this.aiService.suggestTags(text);
      } catch (error) {
        this.logger.warn(`Auto-tagging falló al actualizar obligación: ${error.message}`);
      }
    }

    return this.prisma.documentType.update({
      where: { id: docTypeId },
      data: {
        ...data,
        ...(tags && { tags }),
      },
    });
  }

  removeDocumentType(docTypeId: string) {
    return this.prisma.documentType.delete({ where: { id: docTypeId } });
  }

  // Full document types with inheritance
  async getFullDocumentTypes(profileId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      include: {
        documentTypes: true,
        parent: true,
      },
    });

    if (!profile) return { ownDocs: [], allDocs: [] };

    // Get ancestor chain
    const ancestors: any[] = [];
    let current = profile;
    while (current.parentId) {
      const parent = await this.prisma.profile.findUnique({
        where: { id: current.parentId },
        include: { documentTypes: true, parent: true },
      });
      if (parent) {
        ancestors.unshift(parent);
        current = parent as any;
      } else break;
    }

    // Get overrides for this profile
    const overrides = await this.prisma.documentTypeOverride.findMany({
      where: { profileId },
    });
    const overrideMap = new Map(overrides.map((o) => [o.documentTypeId, o]));

    // Build allDocs with stages
    const allDocs: any[] = [];
    let stage = 1;

    for (const ancestor of ancestors) {
      for (const dt of ancestor.documentTypes) {
        const override = overrideMap.get(dt.id);
        allDocs.push({
          ...dt,
          stage,
          stageName: ancestor.name,
          stageProfileId: ancestor.id,
          isRequired: override ? override.isRequired : dt.isRequired,
          originalIsRequired: dt.isRequired,
          overridden: !!override,
        });
      }
      stage++;
    }

    // Own docs
    for (const dt of profile.documentTypes) {
      allDocs.push({
        ...dt,
        stage,
        stageName: profile.name,
        stageProfileId: profile.id,
        originalIsRequired: dt.isRequired,
        overridden: false,
      });
    }

    return {
      ownDocs: profile.documentTypes,
      allDocs,
    };
  }

  // Overrides
  async setOverride(profileId: string, documentTypeId: string, isRequired: boolean) {
    return this.prisma.documentTypeOverride.upsert({
      where: {
        profileId_documentTypeId: { profileId, documentTypeId },
      },
      update: { isRequired },
      create: { profileId, documentTypeId, isRequired },
    });
  }

  async removeOverride(profileId: string, documentTypeId: string) {
    return this.prisma.documentTypeOverride.delete({
      where: {
        profileId_documentTypeId: { profileId, documentTypeId },
      },
    });
  }

  async updateTags(id: string, tags: string[]) {
    return this.prisma.profile.update({
      where: { id },
      data: { tags },
    });
  }

  async updateDocTypeTags(docTypeId: string, tags: string[]) {
    return this.prisma.documentType.update({
      where: { id: docTypeId },
      data: { tags },
    });
  }
}