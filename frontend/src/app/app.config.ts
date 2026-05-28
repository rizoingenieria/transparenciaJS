import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http'; // <--- Importar withInterceptors
import { authInterceptor } from './auth.interceptor'; // <--- Importar tu archivo

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor]) // <--- ACTIVARLO AQUÍ
    )
  ]
};
