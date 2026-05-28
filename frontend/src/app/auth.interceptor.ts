import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // 1. Buscamos la pulsera en el bolsillo (LocalStorage)
  const token = localStorage.getItem('access_token');

  // 2. Si hay token, clonamos la petición y le pegamos el Header
  if (token) {
    const clonedReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(clonedReq);
  }

  // 3. Si no hay token, dejamos pasar la petición tal cual (para el login)
  return next(req);
};
