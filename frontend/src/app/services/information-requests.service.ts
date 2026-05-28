import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class InformationRequestsService {
  private apiUrl = `${environment.apiUrl}/information-requests`;

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }

  // Crear solicitud (CITIZEN)
  createRequest(data: { obligatedSubjectId: string; requestText: string }): Observable<any> {
    return this.http.post(this.apiUrl, data, { headers: this.getHeaders() });
  }

  // Listar solicitudes del usuario autenticado
  getMyRequests(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() });
  }

  // Obtener una solicitud por ID
  getRequestById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() });
  }

  // Obtener estadísticas
  getStats(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/stats/general`, { headers: this.getHeaders() });
  }

  // Obtener ranking (ADMIN/OFFICIAL)
  getRanking(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/stats/ranking`, { headers: this.getHeaders() });
  }

  // Solicitar prórroga (OBLIGATED_SUBJECT)
  requestExtension(requestId: string, justification: string): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${requestId}/extension`,
      { justification },
      { headers: this.getHeaders() }
    );
  }

  // Responder solicitud (OBLIGATED_SUBJECT)
  respondRequest(requestId: string, data: { responseText: string; responseFileUrl?: string }): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${requestId}/respond`,
      data,
      { headers: this.getHeaders() }
    );
  }

  // Solicitar aclaración
  requestClarification(requestId: string, clarificationText: string): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${requestId}/clarification`,
      { clarificationText },
      { headers: this.getHeaders() }
    );
  }

  // Ciudadano responde a una solicitud de aclaración
  respondClarification(requestId: string, clarificationResponse: string): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${requestId}/clarification-response`,
      { clarificationResponse },
      { headers: this.getHeaders() }
    );
  }

}