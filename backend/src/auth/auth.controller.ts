import { Body, Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterCitizenDto } from './dto/register-citizen.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // ==========================================
  // LOGIN EXISTENTE (SIN CAMBIOS)
  // ==========================================
  @HttpCode(HttpStatus.OK)
  @Post('login')
  signIn(@Body() signInDto: Record<string, any>) {
    return this.authService.signIn(signInDto.email, signInDto.password);
  }

  // ==========================================
  // REGISTRO PÚBLICO DE CIUDADANO (NUEVO)
  // ==========================================
  @Post('register/citizen')
  async registerCitizen(@Body() dto: RegisterCitizenDto) {
    return this.authService.registerCitizen(dto);
  }
}