import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { jwtConstants } from './auth.module'; // Importamos la misma clave secreta

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), // Busca el token en el Header "Authorization"
      ignoreExpiration: false, // Si expiró, rechaza la petición
      secretOrKey: jwtConstants.secret, // Verifica que nosotros lo firmamos
    });
  }

  async validate(payload: any) {
    return { 
      id: payload.sub,      // 👈 Cámbialo a 'id' aquí
      userId: payload.sub,  // 👈 (Opcional) Deja este por si te da miedo romper algo
      email: payload.email, 
      role: payload.role 
    };
  }
}
