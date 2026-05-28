import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsArray, IsInt, Min, ValidateNested, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateDocumentTypeDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  isRequired?: boolean = true;

  @IsOptional()
  order?: number = 0;

  @IsBoolean()
  @IsOptional()
  hasExpiration?: boolean = false;

  @IsInt()
  @Min(1)
  @IsOptional()
  expirationDays?: number;

  // --- TRANSPARENCIA ---
  @IsBoolean()
  @IsOptional()
  isPublic?: boolean = true;

  @IsEnum(['TRIMESTRAL', 'MENSUAL'])
  @IsOptional()
  periodicity?: string = 'TRIMESTRAL';
}

export class CreateProfileDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  parentId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateDocumentTypeDto)
  @IsOptional()
  documentTypes?: CreateDocumentTypeDto[];
}

export class SetOverrideDto {
  @IsString()
  @IsNotEmpty()
  documentTypeId: string;

  @IsBoolean()
  isRequired: boolean;
}
