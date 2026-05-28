import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AiService } from 'src/ai/ai.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
  private readonly aiService: AiService,
) {}

  async onModuleInit() {
    const enabled = await this.isAiEnabled();
    this.aiService.setEnabled(enabled);
  }

  async getActivePeriod(): Promise<{ quarter: number; year: number } | null> {
    const [qSetting, ySetting] = await Promise.all([
      this.prisma.systemSetting.findUnique({ where: { key: 'active_period_quarter' } }),
      this.prisma.systemSetting.findUnique({ where: { key: 'active_period_year' } }),
    ]);

    if (!qSetting || !ySetting) return null;

    return {
      quarter: parseInt(qSetting.value),
      year: parseInt(ySetting.value),
    };
  }

  async setActivePeriod(quarter: number, year: number) {
    await Promise.all([
      this.prisma.systemSetting.upsert({
        where: { key: 'active_period_quarter' },
        update: { value: quarter.toString() },
        create: { key: 'active_period_quarter', value: quarter.toString(), description: 'Trimestre activo para subida de documentos' },
      }),
      this.prisma.systemSetting.upsert({
        where: { key: 'active_period_year' },
        update: { value: year.toString() },
        create: { key: 'active_period_year', value: year.toString(), description: 'Año activo para subida de documentos' },
      }),
    ]);

    return { quarter, year };
  }

  async isAiEnabled(): Promise<boolean> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'ai_enabled' },
    });
    return setting ? setting.value === 'true' : true; // default: activado
  }

  async setAiEnabled(enabled: boolean) {
    this.aiService.setEnabled(enabled);
    return this.prisma.systemSetting.upsert({
      where: { key: 'ai_enabled' },
      update: { value: String(enabled) },
      create: { key: 'ai_enabled', value: String(enabled), description: 'Habilitar/deshabilitar IA (Ollama)' },
    });
  }
  
}
