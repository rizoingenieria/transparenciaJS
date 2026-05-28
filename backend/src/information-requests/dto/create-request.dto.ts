import { IsString, IsNotEmpty, IsUUID, MinLength } from 'class-validator';

export class CreateInformationRequestDto {
  @IsUUID()
  @IsNotEmpty()
  obligatedSubjectId: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(20, { message: 'La solicitud debe tener al menos 20 caracteres' })
  requestText: string;
}