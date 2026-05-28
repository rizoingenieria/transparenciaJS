import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  userId?: string;
  userEmail?: string;
  oldValue?: any;
  newValue?: any;
  ip?: string;
  userAgent?: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuditService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private getHeaders() {
    const token = localStorage.getItem('access_token');
    return { headers: new HttpHeaders({ 'Authorization': `Bearer ${token}` }) };
  }

  getLogs(filters?: {
    entity?: string;
    userId?: string;
    action?: string;
    from?: string;
    to?: string;
    limit?: number;
  }) {
    let params = new HttpParams();
    if (filters?.entity) params = params.set('entity', filters.entity);
    if (filters?.userId) params = params.set('userId', filters.userId);
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    if (filters?.limit) params = params.set('limit', filters.limit.toString());

    return this.http.get<AuditLog[]>(`${this.apiUrl}/audit`, { 
      ...this.getHeaders(),
      params 
    });
  }

  getEntityHistory(entity: string, entityId: string) {
    const params = new HttpParams()
      .set('entity', entity)
      .set('entityId', entityId);

    return this.http.get<AuditLog[]>(`${this.apiUrl}/audit/entity`, {
      ...this.getHeaders(),
      params
    });
  }
}