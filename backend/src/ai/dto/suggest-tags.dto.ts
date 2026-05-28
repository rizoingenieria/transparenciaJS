import { IsString, MinLength } from 'class-validator';

export class SuggestTagsDto {
  @IsString()
  @MinLength(10, { message: 'El texto debe tener al menos 10 caracteres' })
  text: string;
}