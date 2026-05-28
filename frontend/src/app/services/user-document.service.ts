import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UserDocumentService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private getHeaders() {
    const token = localStorage.getItem('access_token');
    return { headers: new HttpHeaders({ 'Authorization': `Bearer ${token}` }) };
  }

  // Citizen
  getMyChecklist(period?: string) {
    let url = `${this.apiUrl}/user-documents/my-checklist`;
    if (period) url += `?period=${period}`;
    return this.http.get<any>(url, this.getHeaders());
  }

  uploadDocument(data: { documentTypeId: string; fileUrl: string }) {
    return this.http.post<any>(`${this.apiUrl}/user-documents`, data, this.getHeaders());
  }

  deleteDocument(userDocumentId: string) {
    return this.http.delete(`${this.apiUrl}/user-documents/${userDocumentId}`, this.getHeaders());
  }

  // Admin
  getUserChecklist(userId: string, period?: string) {
    let url = `${this.apiUrl}/user-documents/user/${userId}`;
    if (period) url += `?period=${period}`;
    return this.http.get<any>(url, this.getHeaders());
  }

  updateStatus(userDocumentId: string, data: { status: string; rejectionReason?: string }) {
    return this.http.patch<any>(`${this.apiUrl}/user-documents/${userDocumentId}/status`, data, this.getHeaders());
  }

  requestReupload(userDocumentId: string, notes?: string) {
    return this.http.patch<any>(
      `${this.apiUrl}/user-documents/${userDocumentId}/request-reupload`,
      { notes },
      this.getHeaders()
    );
  }
}