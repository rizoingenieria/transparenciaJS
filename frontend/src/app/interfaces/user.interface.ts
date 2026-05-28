export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'CITIZEN' | 'OBLIGATED_SUBJECT' | 'OFFICIAL' | 'ADMIN' | 'ADMINISTRATIVE_AREA';
  documentUrl?: string;
  isActive: boolean;
  profileId?: string;
  profile?: Profile;
  // NUEVO: múltiples perfiles
  profiles?: UserProfile[];
}

export interface UserProfile {
  id: string;
  userId: string;
  profileId: string;
  profile: Profile;
  assignedAt: string;
}

export interface Profile {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  parent?: Profile;
  documentTypes: DocumentType[];
  tags?: string[];
  isActive?: boolean;
  _count?: { users: number; children: number };
}

export interface DocumentType {
  id: string;
  name: string;
  description?: string;
  isRequired: boolean;
  isPublic: boolean;
  order: number;
  hasExpiration: boolean;
  expirationDays?: number;
  tags?: string[];
  periodicity?: 'TRIMESTRAL' | 'MENSUAL' | 'ANUAL';
}

export interface ComplianceStats {
  totalUsers: number;
  compliant: number;
  nonCompliant: number;
  compliancePercent: number;
  nonCompliancePercent: number;
  fullyVerified: number;
  pendingVerification: number;
  nonCompliantUsers: any[];
  pendingVerificationUsers: any[];
  verifiedUsers: any[];
}