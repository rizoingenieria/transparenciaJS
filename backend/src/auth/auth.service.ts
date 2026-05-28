import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { RegisterCitizenDto } from './dto/register-citizen.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private prisma: PrismaService
  ) {}

  // ==========================================
  // LOGIN EXISTENTE (SIN CAMBIOS)
  // ==========================================
  async signIn(email: string, pass: string): Promise<any> {
    // 1. Buscamos al usuario por email
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // 2. Verificamos contraseña con bcrypt
    const isPasswordValid = await bcrypt.compare(pass, user.password);
    
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // 3. Generamos el Token
    const payload = { sub: user.id, email: user.email, role: user.role };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        email: user.email,
        fullName: user.fullName,
        role: user.role
      }
    };
  }

  // ==========================================
  // REGISTRO PÚBLICO DE CIUDADANO (NUEVO)
  // ==========================================
  async registerCitizen(dto: RegisterCitizenDto) {

    // Validar que las contraseñas coincidan
    if (dto.password !== dto.passwordConfirmation) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    // Verificar si el correo ya está registrado
    const existingUser = await this.usersService.findByEmail(dto.email);

    if (existingUser) {
      throw new ConflictException('El correo electrónico ya está registrado');
    }

    // Hashear contraseña
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    // Construir nombre completo
    const fullName = 'Solicitante de Información'; // Nombre genérico para ciudadanos registrados públicamente

    // Crear usuario con rol CITIZEN
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        fullName,
        role: 'CITIZEN',
        isActive: true
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true
      }
    });

    // Registrar en auditoría
    await this.prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entity: 'users',
        entityId: user.id,
        userEmail: user.email,
        newValue: {
          email: user.email,
          fullName: user.fullName,
          role: user.role
        },
        ip: null,
        userAgent: null
      }
    });

    return {
      message: 'Registro exitoso. Ya puedes iniciar sesión',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role
      }
    };
  }
}