import { Controller, Get, Post, Query, Body } from '@nestjs/common';
import { PublicService } from './public.service';

@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('transparency')
  getTransparencyData(
    @Query('period') period?: string,
    @Query('profileId') profileId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.publicService.getTransparencyData({ period, profileId, subjectId });
  }

  @Get('stats')
  getStats() {
    return this.publicService.getStats();
  }

  @Get('periods')
  getAvailablePeriods() {
    return this.publicService.getAvailablePeriods();
  }

  @Get('subjects')
  getObligatedSubjects() {
    return this.publicService.getObligatedSubjects();
  }

  @Get('fractions')
  getFractions() {
    return this.publicService.getFractions();
  }

  @Get('explorer')
  getExplorerData(@Query('year') year?: string) {
    return this.publicService.getExplorerData(year);
  }

  @Post('chat')
  chatSearch(@Body('query') query: string) {
    return this.publicService.chatSearch(query);
  }


}