import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('compliance')
  @Roles('ADMIN', 'OFFICIAL', 'OBLIGATED_SUBJECT', 'ADMINISTRATIVE_AREA')
  getComplianceStats(
    @Query('year') year?: string,
    @Query('quarter') quarter?: string,
  ) {
    return this.dashboardService.getComplianceStats(
      year ? parseInt(year) : undefined,
      quarter ? parseInt(quarter) : undefined,
    );
  }

  @Get('compliance-report')
  @Roles('ADMIN')
  getComplianceReport(
    @Query('year') year: string,
    @Query('quarter') quarter: string,
  ) {
    return this.dashboardService.getComplianceReport(
      parseInt(year) || new Date().getFullYear(),
      parseInt(quarter) || Math.ceil((new Date().getMonth() + 1) / 3),
    );
  }
}