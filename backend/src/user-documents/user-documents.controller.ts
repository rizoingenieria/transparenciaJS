import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { UserDocumentsService } from './user-documents.service';
import { CreateUserDocumentDto, UpdateUserDocumentStatusDto } from './dto/create-user-document.dto';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from '../auth/admin.guard';

@Controller('user-documents')
@UseGuards(AuthGuard('jwt'))
export class UserDocumentsController {
  constructor(private readonly service: UserDocumentsService) {}

  // ========== CITIZEN ==========

  @Post()
  upload(@Request() req: any, @Body() dto: CreateUserDocumentDto) {
    return this.service.upload(req.user.userId, dto);
  }

  @Get('my-checklist')
  getMyChecklist(@Request() req: any, @Query('period') period?: string) {
    return this.service.getMyChecklist(req.user.userId, period);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  // ========== ADMIN ==========

  @UseGuards(AdminGuard)
  @Get('user/:userId')
  getUserDocuments(@Param('userId') userId: string, @Query('period') period?: string) {
    return this.service.getUserDocuments(userId, period);
  }
  
  @UseGuards(AdminGuard)
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateUserDocumentStatusDto) {
    return this.service.updateStatus(id, dto);
  }

  @UseGuards(AdminGuard)
  @Patch(':id/request-reupload')
  requestReupload(@Param('id') id: string, @Body() body: { notes?: string }) {
    return this.service.requestReupload(id, body.notes);
  }
}