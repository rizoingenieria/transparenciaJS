import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { ComplianceStats } from '../interfaces/user.interface';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private get headers() {
    return new HttpHeaders({
      Authorization: `Bearer ${localStorage.getItem('access_token')}`,
    });
  }

  getComplianceStats(year?: number, quarter?: number) {
    let url = `${this.apiUrl}/dashboard/compliance`;
    const params: string[] = [];
    if (year) params.push(`year=${year}`);
    if (quarter) params.push(`quarter=${quarter}`);
    if (params.length) url += '?' + params.join('&');
    return this.http.get<ComplianceStats>(url, { headers: this.headers });
  }

  getComplianceReport(year: number, quarter: number) {
    return this.http.get<any>(`${this.apiUrl}/dashboard/compliance-report?year=${year}&quarter=${quarter}`, { headers: this.headers });
  }
}