import { IsString, IsNotEmpty, IsOptional, IsUrl } from 'class-validator';

export class RespondRequestDto {
  @IsString()
  @IsNotEmpty()
  responseText: string;

  @IsUrl()
  @IsOptional()
  responseFileUrl?: string;
}