import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './jwt.strategy'; // <--- 1. IMPORTAR
import { PrismaModule } from '../prisma.module';

export const jwtConstants = {
  secret: 'MI_PALABRA_SECRETA_SUPER_SEGURA',
};

@Module({
  imports: [
    UsersModule,
    PassportModule,
    PrismaModule,
    JwtModule.register({
      global: true,
      secret: jwtConstants.secret,
      signOptions: { expiresIn: '1h' },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy // <--- 2. AGREGAR AQUÍ
  ], 
  exports: [AuthService],
})
export class AuthModule {}
