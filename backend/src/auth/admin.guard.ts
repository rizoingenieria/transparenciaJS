import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Verificamos si el usuario existe y si su rol es ADMIN
    if (user && user.role === 'ADMIN') {
      return true;
    }

    throw new ForbiddenException('⛔ Acceso denegado: Se requieren permisos de Administrador.');
  }
}