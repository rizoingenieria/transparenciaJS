import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class ExtensionRequestDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(30, { message: 'La justificación debe tener al menos 30 caracteres' })
  justification: string;
}