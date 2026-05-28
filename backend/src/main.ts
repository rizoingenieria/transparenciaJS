import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // --- ACTIVAR CORS ---
  app.enableCors(); 
  // En producción esto debe ser más estricto, ej: { origin: 'midominio.com' }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
