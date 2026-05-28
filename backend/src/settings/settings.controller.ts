import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from '../auth/admin.guard';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  // Cualquier usuario autenticado puede consultar el periodo activo
  @Get('active-period')
  @UseGuards(AuthGuard('jwt'))
  getActivePeriod() {
    return this.settingsService.getActivePeriod();
  }

  // Solo ADMIN puede definir el periodo
  @Put('active-period')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  setActivePeriod(@Body() body: { quarter: number; year: number }) {
    return this.settingsService.setActivePeriod(body.quarter, body.year);
  }

  @Get('ai-enabled')
  @UseGuards(AuthGuard('jwt'))
  getAiEnabled() {
    return this.settingsService.isAiEnabled();
  }

  @Put('ai-enabled')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  setAiEnabled(@Body() body: { enabled: boolean }) {
    return this.settingsService.setAiEnabled(body.enabled);
  }
  
}
