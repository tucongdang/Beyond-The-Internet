export type TechnicalRole = 'SERVER_OPERATOR' | 'LED_OPERATOR' | 'STAGE_COORDINATOR';
export type AdminRole = 'SUPER_ADMIN' | 'OPERATOR';
export type AdminStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';

export interface StoredAdminUser {
  id: string;
  username: string;
  fullName: string;
  technicalRole: TechnicalRole;
  role: AdminRole;
  status: AdminStatus;
  authProvider: 'local' | 'google';
  email?: string;
  emailVerified?: boolean;
  passwordHash?: string;
  salt?: string;
  createdAt: number;
  approvedAt?: number;
  approvedBy?: string;
  revokedAt?: number;
  revokedBy?: string;
  lastLoginAt?: number;
  note?: string;
  activationCode?: string;
  resetCode?: string;
  resetExpiresAt?: number;
}

export interface StoredAudienceUser {
  uid: string;
  username: string;
  name: string;
  mssv: string;
  gender?: string;
  birthYear?: string;
  anonymizedUid: string;
  email?: string;
  emailVerified?: boolean;
  teamId?: string;
  teamName?: string;
  note?: string;
  authProvider: 'local' | 'google';
  passwordHash?: string;
  salt?: string;
  registeredAt: number;
  lastLoginAt?: number;
  isActivated?: boolean;
  activationCode?: string;
  resetCode?: string;
  resetExpiresAt?: number;
  consentGiven?: boolean;
  consentTimestamp?: number;
  consentVersion?: string;
  ageConfirmation?: boolean;
}

export interface AdminSessionPayload {
  sub: string;
  username: string;
  role: AdminRole;
  iat: number;
  exp: number;
}

export interface CaptchaChallenge {
  answer: string;
  expiresAt: number;
}
