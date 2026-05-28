import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  registerCitizen(data: {
    email: string;
    password: string;
    passwordConfirmation: string;
  }): Observable<any> {
    return this.http.post(`${this.apiUrl}/auth/register/citizen`, data);
  }
}