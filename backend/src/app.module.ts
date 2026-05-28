import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { StorageModule } from './storage/storage.module';
import { ProfilesModule } from './profiles/profiles.module';
import { PublicModule } from './public/public.module';
import { UserDocumentsModule } from './user-documents/user-documents.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AuditModule } from './audit/audit.module';
import { InformationRequestsModule } from './information-requests/information-requests.module';
import { AiModule } from './ai/ai.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    AuditModule,
    UsersModule, 
    AuthModule, 
    StorageModule, 
    ProfilesModule, 
    PublicModule, 
    UserDocumentsModule, 
    DashboardModule,
    InformationRequestsModule,
    AiModule,
    SettingsModule,
  ],
  controllers: [AppController],
  providers: [AppService, PrismaService],
})
export class AppModule {}
