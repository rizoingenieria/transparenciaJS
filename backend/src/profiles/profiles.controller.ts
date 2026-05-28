import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ProfilesService } from './profiles.service';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from '../auth/admin.guard';

@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  create(@Body() createProfileDto: any) {
    return this.profilesService.create(createProfileDto);
  }

  @Get()
  findAll() {
    return this.profilesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.profilesService.findOne(id);
  }

  @Get(':id/full-document-types')
  getFullDocumentTypes(@Param('id') id: string) {
    return this.profilesService.getFullDocumentTypes(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  update(@Param('id') id: string, @Body() updateProfileDto: any) {
    return this.profilesService.update(id, updateProfileDto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  remove(@Param('id') id: string) {
    return this.profilesService.remove(id);
  }

  // Document Types
  @Post(':id/document-types')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  addDocumentType(@Param('id') id: string, @Body() dto: any) {
    return this.profilesService.addDocumentType(id, dto);
  }

  @Patch('document-types/:docTypeId')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  updateDocumentType(@Param('docTypeId') docTypeId: string, @Body() dto: any) {
    return this.profilesService.updateDocumentType(docTypeId, dto);
  }

  @Delete('document-types/:docTypeId')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  removeDocumentType(@Param('docTypeId') docTypeId: string) {
    return this.profilesService.removeDocumentType(docTypeId);
  }

  // Overrides
  @Post(':id/overrides/:docTypeId')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  setOverride(
    @Param('id') profileId: string,
    @Param('docTypeId') docTypeId: string,
    @Body() dto: { isRequired: boolean },
  ) {
    return this.profilesService.setOverride(profileId, docTypeId, dto.isRequired);
  }

  @Delete(':id/overrides/:docTypeId')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  removeOverride(
    @Param('id') profileId: string,
    @Param('docTypeId') docTypeId: string,
  ) {
    return this.profilesService.removeOverride(profileId, docTypeId);
  }

  @Patch(':id/tags')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  updateProfileTags(@Param('id') id: string, @Body() body: { tags: string[] }) {
    return this.profilesService.updateTags(id, body.tags);
  }

  @Patch('document-types/:docTypeId/tags')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  updateDocTypeTags(@Param('docTypeId') docTypeId: string, @Body() body: { tags: string[] }) {
    return this.profilesService.updateDocTypeTags(docTypeId, body.tags);
  }
  
}