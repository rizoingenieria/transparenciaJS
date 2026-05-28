import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

export interface CreateAuditDto {
  action: string;
  entity: string;
  entityId?: string;
  userId?: string;
  userEmail?: string;
  oldValue?: any;
  newValue?: any;
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(data: CreateAuditDto) {
    return this.prisma.auditLog.create({
      data: {
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        userId: data.userId,
        userEmail: data.userEmail,
        oldValue: data.oldValue || undefined,
        newValue: data.newValue || undefined,
        ip: data.ip,
        userAgent: data.userAgent,
      },
    });
  }

  async findAll(filters?: {
    entity?: string;
    userId?: string;
    action?: string;
    from?: Date;
    to?: Date;
    limit?: number;
  }) {
    const where: any = {};

    if (filters?.entity) where.entity = filters.entity;
    if (filters?.userId) where.userId = filters.userId;
    if (filters?.action) where.action = filters.action;
    if (filters?.from || filters?.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = filters.from;
      if (filters.to) where.createdAt.lte = filters.to;
    }

    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 100,
    });
  }

  async getEntityHistory(entity: string, entityId: string) {
    return this.prisma.auditLog.findMany({
      where: { entity, entityId },
      orderBy: { createdAt: 'desc' },
    });
  }
}