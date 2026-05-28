import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, user } = request;

    // Solo auditar métodos que modifican datos
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      return next.handle();
    }

    // Extraer entidad y ID de la URL
    const { entity, entityId } = this.parseUrl(url);

    // Ignorar rutas que no queremos auditar
    if (this.shouldSkip(url)) {
      return next.handle();
    }

    const action = this.methodToAction(method);
    const ip = request.ip || request.headers['x-forwarded-for'];
    const userAgent = request.headers['user-agent'];

    return next.handle().pipe(
      tap({
        next: (response) => {
          // Log asíncrono para no bloquear respuesta
          this.auditService.log({
            action,
            entity,
            entityId: entityId || response?.id,
            userId: user?.userId,
            userEmail: user?.email,
            oldValue: method === 'DELETE' ? body : undefined,
            newValue: ['POST', 'PATCH', 'PUT'].includes(method) ? this.sanitize(body) : undefined,
            ip,
            userAgent,
          }).catch(err => console.error('Audit log error:', err));
        },
        error: () => {
          // No registrar si la operación falló
        },
      }),
    );
  }

  private parseUrl(url: string): { entity: string; entityId?: string } {
    // Remover query params
    const path = url.split('?')[0];
    const segments = path.split('/').filter(Boolean);

    // Detectar patrones como /users/uuid o /profiles/uuid/document-types
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    let entity = segments[0] || 'unknown';
    let entityId: string | undefined;

    for (let i = 0; i < segments.length; i++) {
      if (uuidRegex.test(segments[i])) {
        entityId = segments[i];
        entity = segments[i - 1] || entity;
        break;
      }
    }

    return { entity, entityId };
  }

  private methodToAction(method: string): string {
    const map: Record<string, string> = {
      POST: 'CREATE',
      PATCH: 'UPDATE',
      PUT: 'UPDATE',
      DELETE: 'DELETE',
    };
    return map[method] || method;
  }

  private shouldSkip(url: string): boolean {
    const skipPatterns = [
      '/auth/login',
      '/storage/upload',
      '/public/',
    ];
    return skipPatterns.some(pattern => url.includes(pattern));
  }

  private sanitize(body: any): any {
    if (!body) return body;
    const sanitized = { ...body };
    // Remover campos sensibles
    delete sanitized.password;
    delete sanitized.token;
    return sanitized;
  }
}