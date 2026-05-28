import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Patch,
  InternalServerErrorException, 
  ForbiddenException
} from '@nestjs/common';
import { InformationRequestsService } from './information-requests.service';
import { CreateInformationRequestDto } from './dto/create-request.dto';
import { RespondRequestDto } from './dto/respond-request.dto';
import { ExtensionRequestDto } from './dto/extension-request.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('information-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InformationRequestsController {
  constructor(private readonly service: InformationRequestsService) {}

  @Post()
  @Roles('CITIZEN')
  create(@Request() req: any, @Body() dto: CreateInformationRequestDto) {
    // Si .sub te da undefined, usa .id. 
    // Lo más seguro es que tu JwtStrategy haga: return { id: payload.sub, ... }
    const citizenId = req.user.id || req.user.sub; 
    
    if (!citizenId) {
       console.error('ESTRUCTURA DE USER:', req.user); // Esto te dirá el nombre real de la propiedad
       throw new InternalServerErrorException('No se pudo identificar al ciudadano');
    }

    return this.service.create(citizenId, dto);
  }

  @Get()
  findAll(@Request() req: any) {
    return this.service.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.service.findOne(id, req.user.id, req.user.role);
  }

  @Patch(':id/extension')
  @Roles('OBLIGATED_SUBJECT', 'ADMIN')
  requestExtension(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: ExtensionRequestDto
  ) {
    return this.service.requestExtension(id, req.user.id, dto, req.user.role);
  }

  @Patch(':id/clarification')
  @Roles('OBLIGATED_SUBJECT', 'ADMIN')
  requestClarification(
    @Param('id') id: string,
    @Request() req: any,
    @Body('clarificationText') clarificationText: string
  ) {
    return this.service.requestClarification(id, req.user.id, clarificationText, req.user.role);
  }

  @Patch(':id/respond')
  @Roles('OBLIGATED_SUBJECT', 'ADMIN')
  respond(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: RespondRequestDto
  ) {
    return this.service.respond(id, req.user.id, dto, req.user.role);
  }

  @Get('stats/general')
  @Roles('ADMIN', 'OFFICIAL', 'OBLIGATED_SUBJECT')
  getStats(@Request() req: any) {
    const userId = req.user.role === 'OBLIGATED_SUBJECT' ? req.user.id : undefined;
    return this.service.getStats(userId, req.user.role);
  }

  @Get('stats/ranking')
  @Roles('ADMIN', 'OFFICIAL')
  getComplianceRanking() {
    return this.service.getComplianceRanking();
  }

  @Post('cron/mark-expired')
  @Roles('ADMIN')
  markExpired() {
    return this.service.markExpired();
  }

  @Patch(':id/clarification-response')
  @Roles('CITIZEN')
  async respondToClarification(
    @Param('id') id: string,
    @Body() dto: { clarificationResponse: string }
  ) {
    return this.service.respondToClarification(id, dto.clarificationResponse);
  }

  @Patch(':id/tags')
  @Roles('ADMIN')
  updateTags(
    @Param('id') id: string,
    @Body() body: { tags: string[] },
  ) {
    return this.service.updateTags(id, body.tags);
  }

}