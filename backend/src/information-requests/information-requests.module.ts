import { Module } from '@nestjs/common';
import { InformationRequestsService } from './information-requests.service';
import { InformationRequestsController } from './information-requests.controller';
import { PrismaModule } from '../prisma.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [PrismaModule, AiModule],
  controllers: [InformationRequestsController],
  providers: [InformationRequestsService],
  exports: [InformationRequestsService]
})
export class InformationRequestsModule {}