import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';

export class CreateUserDocumentDto {
  @IsString()
  @IsNotEmpty()
  documentTypeId: string;

  @IsString()
  @IsNotEmpty()
  fileUrl: string;

  @IsString()
  @IsOptional()
  notes?: string;

  // --- TRANSPARENCIA: Periodo del documento ---
  @IsString()
  @IsOptional()
  period?: string;
}

export class UpdateUserDocumentStatusDto {
  @IsEnum(['PENDING', 'UPLOADED', 'VERIFIED', 'REJECTED', 'REQUIRES_REUPLOAD'])
  status: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}