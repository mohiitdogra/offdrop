export interface UserDto {
  id: string;
  email: string;
  handle: string;
  displayName: string;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface HandleCheckResponse {
  available: boolean;
  handle: string;
  message?: string | null;
}

export interface SendOtpResponse {
  message: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export type TransferStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'Expired';

export interface TransferFileDto {
  id: string;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  downloadCount: number;
  requiresCaution?: boolean;
  cautionReason?: string | null;
}

export interface TransferDto {
  id: string;
  senderHandle: string;
  senderDisplayName: string;
  recipientHandle: string;
  recipientDisplayName: string;
  title?: string | null;
  description?: string | null;
  note?: string | null;
  totalSizeBytes: number;
  status: TransferStatus;
  createdAt: string;
  approvedAt?: string | null;
  expiresAt: string;
  files: TransferFileDto[];
  hasCautionFiles?: boolean;
  cautionMessage?: string | null;
}