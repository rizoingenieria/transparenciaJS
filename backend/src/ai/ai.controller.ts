import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import { SuggestTagsDto } from './dto/suggest-tags.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('suggest-tags')
  async suggestTags(@Body() dto: SuggestTagsDto) {
    const tags = await this.aiService.suggestTags(dto.text);
    return { tags };
  }

  @Get('health')
  async health() {
    return this.aiService.healthCheck();
  }
}