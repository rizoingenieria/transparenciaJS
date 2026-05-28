import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private getHeaders() {
    const token = localStorage.getItem('access_token');
    return { headers: new HttpHeaders({ 'Authorization': `Bearer ${token}` }) };
  }

  // CRUD Perfiles
  create(data: any) {
    return this.http.post<any>(`${this.apiUrl}/profiles`, data, this.getHeaders());
  }

  getAll() {
    return this.http.get<any[]>(`${this.apiUrl}/profiles`, this.getHeaders());
  }

  getOne(id: string) {
    return this.http.get<any>(`${this.apiUrl}/profiles/${id}`, this.getHeaders());
  }

  update(id: string, data: any) {
    return this.http.patch<any>(`${this.apiUrl}/profiles/${id}`, data, this.getHeaders());
  }

  delete(id: string) {
    return this.http.delete(`${this.apiUrl}/profiles/${id}`, this.getHeaders());
  }

  // Herencia: DocumentTypes completos
  getFullDocumentTypes(profileId: string) {
    return this.http.get<any>(`${this.apiUrl}/profiles/${profileId}/full-document-types`, this.getHeaders());
  }

  // Maestro-Detalle DocumentTypes
  addDocumentType(profileId: string, data: any) {
    return this.http.post<any>(`${this.apiUrl}/profiles/${profileId}/document-types`, data, this.getHeaders());
  }

  updateDocumentType(docTypeId: string, data: any) {
    return this.http.patch<any>(`${this.apiUrl}/profiles/document-types/${docTypeId}`, data, this.getHeaders());
  }

  removeDocumentType(docTypeId: string) {
    return this.http.delete(`${this.apiUrl}/profiles/document-types/${docTypeId}`, this.getHeaders());
  }

  // Overrides de isRequired
  setOverride(profileId: string, documentTypeId: string, isRequired: boolean) {
    return this.http.post<any>(`${this.apiUrl}/profiles/${profileId}/overrides`, { documentTypeId, isRequired }, this.getHeaders());
  }

  removeOverride(profileId: string, documentTypeId: string) {
    return this.http.delete(`${this.apiUrl}/profiles/${profileId}/overrides/${documentTypeId}`, this.getHeaders());
  }

  updateProfileTags(profileId: string, tags: string[]) {
    return this.http.patch<any>(`${this.apiUrl}/profiles/${profileId}/tags`, { tags }, this.getHeaders());
  }

  updateDocTypeTags(docTypeId: string, tags: string[]) {
    return this.http.patch<any>(`${this.apiUrl}/profiles/document-types/${docTypeId}/tags`, { tags }, this.getHeaders());
  }

  
}