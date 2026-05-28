import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { User } from '../interfaces/user.interface';
import { environment } from '../../environments/environment'; // 1. Importamos la config
import { tap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private http = inject(HttpClient);
  
  // 2. CAMBIO CLAVE: Usamos la variable de entorno
  // Esto leerá 'http://localhost:3000' en local, o tu dominio real en producción
  private apiUrl = environment.apiUrl; 

  // Señales de Estado
  users = signal<User[]>([]);
  isLoggedIn = signal<boolean>(!!localStorage.getItem('access_token')); 

  login(email: string, pass: string) {
    return this.http.post<any>(`${this.apiUrl}/auth/login`, { email, password: pass }).pipe(
      tap(response => {
        // Guardamos el token en el navegador
        localStorage.setItem('access_token', response.access_token);
        this.isLoggedIn.set(true);
      })
    );
  }

  logout() {
    localStorage.removeItem('access_token');
    this.isLoggedIn.set(false);
    this.users.set([]); 
  }

  getUsers() {
    return this.http.get<User[]>(`${this.apiUrl}/users`).pipe(
      tap(users => this.users.set(users))
    );
  }

  create(userData: any) {
    return this.http.post<User>(`${this.apiUrl}/users`, userData).pipe(
      tap(() => this.getUsers().subscribe())
    );
  }

  delete(id: string) {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    
    return this.http.delete(`${this.apiUrl}/users/${id}`, { headers });
  }

  update(id: string, userData: any) {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    return this.http.patch(`${this.apiUrl}/users/${id}`, userData, { headers });
  }

  getProfile() {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    
    // Llamamos al endpoint "espejo"
    return this.http.get<any>(`${this.apiUrl}/users/profile`, { headers });
  }
}