import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  // Obtener descendientes de un profile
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

  async getComplianceStats(year?: number, quarter?: number) {
    // Calcular periodos válidos para filtrar documentos
    const periodFilter = (year && quarter)
      ? this.getQuarterPeriods(year, quarter)
      : null;

    const users = await this.prisma.user.findMany({
      where: {
        role: { not: 'ADMIN' },
        profiles: { some: {} },
      },
      include: {
        profiles: { include: { profile: true } },
        userDocuments: periodFilter
          ? {
              where: {
                OR: [
                  { period: null },
                  ...periodFilter.map(p => ({ period: { startsWith: p } })),
                ],
              },
            }
          : true,
      },
    });

    const totalUsers = users.length;
    let compliant = 0;
    let fullyVerified = 0;
    let pendingVerification = 0;

    const nonCompliantUsers: any[] = [];
    const pendingVerificationUsers: any[] = [];
    const verifiedUsers: any[] = [];

    for (const user of users) {
      // Obtener todos los profileIds efectivos
      const effectiveProfileIds = new Set<string>();
      for (const up of user.profiles) {
        effectiveProfileIds.add(up.profileId);
        const descendants = await this.getDescendantIds(up.profileId);
        descendants.forEach((id) => effectiveProfileIds.add(id));
      }

      // Obtener DocumentTypes requeridos
      const requiredDocs = await this.prisma.documentType.findMany({
        where: {
          profileId: { in: Array.from(effectiveProfileIds) },
          isRequired: true,
        },
        include: { profile: true },
      });

      if (requiredDocs.length === 0) {
        compliant++;
        fullyVerified++;
        continue;
      }

      const missingDocuments: any[] = [];
      let allUploaded = true;
      let allVerified = true;
      let hasPendingReview = false;

      for (const docType of requiredDocs) {
        const userDoc = user.userDocuments.find(
          (ud) => ud.documentTypeId === docType.id,
        );

        const isExpired =
          docType.hasExpiration &&
          userDoc?.uploadedAt &&
          docType.expirationDays &&
          new Date().getTime() - new Date(userDoc.uploadedAt).getTime() >
            docType.expirationDays * 24 * 60 * 60 * 1000;

        if (!userDoc || isExpired) {
          allUploaded = false;
          allVerified = false;
          missingDocuments.push({
            id: docType.id,
            name: docType.name,
            stageName: docType.profile.name,
            reason: isExpired ? 'expired' : 'missing',
          });
        } else {
          if (userDoc.status === 'UPLOADED') {
            hasPendingReview = true;
            allVerified = false;
          } else if (userDoc.status !== 'VERIFIED') {
            allVerified = false;
            if (
              userDoc.status === 'REJECTED' ||
              userDoc.status === 'REQUIRES_REUPLOAD'
            ) {
              allUploaded = false;
              missingDocuments.push({
                id: docType.id,
                name: docType.name,
                stageName: docType.profile.name,
                reason: userDoc.status.toLowerCase(),
              });
            }
          }
        }
      }

      const profileNames = user.profiles.map((p) => p.profile.name).join(', ');

      if (allUploaded) {
        compliant++;
        if (allVerified) {
          fullyVerified++;
          verifiedUsers.push({
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            profileName: profileNames,
          });
        }
      } else {
        nonCompliantUsers.push({
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileName: profileNames,
          missingDocuments,
        });
      }

      if (hasPendingReview) {
        pendingVerification++;
        pendingVerificationUsers.push({
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileName: profileNames,
        });
      }
    }

    const nonCompliant = totalUsers - compliant;

    return {
      totalUsers,
      compliant,
      nonCompliant,
      compliancePercent: totalUsers > 0 ? Math.round((compliant / totalUsers) * 100) : 0,
      nonCompliancePercent: totalUsers > 0 ? Math.round((nonCompliant / totalUsers) * 100) : 0,
      fullyVerified,
      pendingVerification,
      nonCompliantUsers,
      pendingVerificationUsers,
      verifiedUsers,
    };
  }

  // ==========================================
  // REPORTE DE CUMPLIMIENTO POR TRIMESTRE
  // ==========================================
  private getQuarterPeriods(year: number, quarter: number): string[] {
    const monthRanges: Record<number, number[]> = {
      1: [1, 2, 3],
      2: [4, 5, 6],
      3: [7, 8, 9],
      4: [10, 11, 12],
    };
    const months = monthRanges[quarter] || [1, 2, 3];
    const periods: string[] = [];

    months.forEach(m => {
      periods.push(`${year}-${String(m).padStart(2, '0')}`);
    });
    periods.push(`${year}-Q${quarter}`);
    periods.push(`${year}-T${quarter}`);

    return periods;
  }

  async getComplianceReport(year: number, quarter: number) {
    const quarterLabels: Record<number, string> = {
      1: 'Trimestre 1 (Enero - Marzo)',
      2: 'Trimestre 2 (Abril - Junio)',
      3: 'Trimestre 3 (Julio - Septiembre)',
      4: 'Trimestre 4 (Octubre - Diciembre)',
    };

    const periodPrefixes = this.getQuarterPeriods(year, quarter);

    const users = await this.prisma.user.findMany({
      where: {
        role: { in: ['OBLIGATED_SUBJECT', 'ADMINISTRATIVE_AREA'] },
        isActive: true,
        profiles: { some: {} },
      },
      include: {
        profiles: {
          include: {
            profile: {
              include: {
                documentTypes: {
                  where: { isRequired: true },
                },
              },
            },
          },
        },
        userDocuments: {
          where: {
            OR: [
              { period: null },
              ...periodPrefixes.map(p => ({ period: { startsWith: p } })),
            ],
          },
        },
      },
    });

    const areas: any[] = [];
    let globalRequired = 0;
    let globalVerified = 0;
    let globalUploaded = 0;
    let globalPending = 0;
    let globalRejected = 0;
    let globalMissing = 0;

    for (const user of users) {
      const requiredDocTypes: any[] = [];

      for (const up of user.profiles) {
        for (const dt of up.profile.documentTypes) {
          if (!requiredDocTypes.find(r => r.id === dt.id)) {
            requiredDocTypes.push(dt);
          }
        }
        const descendantIds = await this.getDescendantIds(up.profileId);
        if (descendantIds.length > 0) {
          const descendantDocs = await this.prisma.documentType.findMany({
            where: {
              profileId: { in: descendantIds },
              isRequired: true,
            },
          });
          for (const dt of descendantDocs) {
            if (!requiredDocTypes.find(r => r.id === dt.id)) {
              requiredDocTypes.push(dt);
            }
          }
        }
      }

      const totalRequired = requiredDocTypes.length;
      let verified = 0;
      let uploaded = 0;
      let pending = 0;
      let rejected = 0;
      let missing = 0;

      for (const dt of requiredDocTypes) {
        const userDoc = user.userDocuments.find(ud => ud.documentTypeId === dt.id);
        if (!userDoc) {
          missing++;
        } else if (userDoc.status === 'VERIFIED') {
          verified++;
        } else if (userDoc.status === 'UPLOADED') {
          uploaded++;
        } else if (userDoc.status === 'REJECTED' || userDoc.status === 'REQUIRES_REUPLOAD') {
          rejected++;
        } else {
          pending++;
        }
      }

      const compliancePercent = totalRequired > 0 ? Math.round((verified / totalRequired) * 100) : 100;

      areas.push({
        id: user.id,
        name: user.fullName,
        role: user.role,
        totalRequired,
        verified,
        uploaded,
        pending,
        rejected,
        missing,
        compliancePercent,
      });

      globalRequired += totalRequired;
      globalVerified += verified;
      globalUploaded += uploaded;
      globalPending += pending;
      globalRejected += rejected;
      globalMissing += missing;
    }

    const globalCompliancePercent = globalRequired > 0
      ? Math.round((globalVerified / globalRequired) * 100)
      : 0;

    return {
      year,
      quarter,
      quarterLabel: quarterLabels[quarter] || `Trimestre ${quarter}`,
      global: {
        totalRequired: globalRequired,
        verified: globalVerified,
        uploaded: globalUploaded,
        pending: globalPending,
        rejected: globalRejected,
        missing: globalMissing,
        compliancePercent: globalCompliancePercent,
      },
      areas: areas.sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}