import { Module } from '@nestjs/common';
import { UserDocumentsService } from './user-documents.service';
import { UserDocumentsController } from './user-documents.controller';
import { PrismaService } from '../prisma.service';
import { StorageModule } from '../storage/storage.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [StorageModule, ProfilesModule, AiModule],
  controllers: [UserDocumentsController],
  providers: [UserDocumentsService, PrismaService],
  exports: [UserDocumentsService],
})
export class UserDocumentsModule {}
