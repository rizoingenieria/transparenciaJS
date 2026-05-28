import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private getHeaders() {
    const token = localStorage.getItem('access_token');
    return { headers: new HttpHeaders({ 'Authorization': `Bearer ${token}` }) };
  }

  getActivePeriod(): Observable<{ quarter: number; year: number } | null> {
    return this.http.get<{ quarter: number; year: number } | null>(
      `${this.apiUrl}/settings/active-period`,
      this.getHeaders()
    );
  }

  setActivePeriod(quarter: number, year: number): Observable<{ quarter: number; year: number }> {
    return this.http.put<{ quarter: number; year: number }>(
      `${this.apiUrl}/settings/active-period`,
      { quarter, year },
      this.getHeaders()
    );
  }

  getAiEnabled(): Observable<boolean> {
    return this.http.get<boolean>(`${this.apiUrl}/settings/ai-enabled`, this.getHeaders());
  }

  setAiEnabled(enabled: boolean): Observable<any> {
    return this.http.put(`${this.apiUrl}/settings/ai-enabled`, { enabled }, this.getHeaders());
  }
  
}
