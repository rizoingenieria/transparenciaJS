import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PublicService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  getTransparencyData(filters?: { period?: string; profileId?: string; subjectId?: string }) {
    let url = `${this.apiUrl}/public/transparency`;
    const params: string[] = [];
    
    if (filters?.period) params.push(`period=${filters.period}`);
    if (filters?.profileId) params.push(`profileId=${filters.profileId}`);
    if (filters?.subjectId) params.push(`subjectId=${filters.subjectId}`);
    
    if (params.length) url += '?' + params.join('&');
    
    return this.http.get<any[]>(url);
  }

  getExplorerData(year?: string) {
    const url = year
      ? `${this.apiUrl}/public/explorer?year=${year}`
      : `${this.apiUrl}/public/explorer`;
    return this.http.get<any>(url);
  }

  getStats() {
    return this.http.get<any>(`${this.apiUrl}/public/stats`);
  }

  getAvailablePeriods() {
    return this.http.get<string[]>(`${this.apiUrl}/public/periods`);
  }

  getObligatedSubjects() {    
    return this.http.get<any[]>(`${this.apiUrl}/public/subjects`);  // 👈 CAMBIO
  }

  getFractions() {
    return this.http.get<any[]>(`${this.apiUrl}/public/fractions`);
  }

  chatSearch(query: string) {
    return this.http.post<any>(`${this.apiUrl}/public/chat`, { query }).pipe(
      map((response) => {
        if (response && response.results) {
          response.results = response.results.map((doc: any) => {
            // 1. Limpiamos la ruta que viene de la DB (quitamos 'storage/' o '/storage/')
            const cleanPath = doc.fileUrl.replace(/^\/?storage\//, '');
            
            // 2. Usamos el objeto URL para que el navegador maneje las diagonales por nosotros
            // Esto es "infalible": evita el https:/ y evita las dobles diagonales //
            try {
              const baseUrl = environment.minioUrl; // 'https://transparencia2.coatepecmunicipio.gob.mx/storage'
              
              // Creamos la URL final: nos aseguramos que entre la base y el path haya una sola /
              const finalUrl = baseUrl.endsWith('/') ? `${baseUrl}${cleanPath}` : `${baseUrl}/${cleanPath}`;
              
              doc.fileUrl = finalUrl;
            } catch (e) {
              console.error("Error construyendo URL", e);
            }

            console.log('🎯 URL FINAL EN CONSOLA:', doc.fileUrl);
            return doc;
          });
        }
        return response;
      })
    );
  }

  sendChatFeedback(chatAuditId: string, useful: boolean) {
    return this.http.patch(`${this.apiUrl}/public/chat/${chatAuditId}/feedback`, { useful });
  }


}