import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Foto } from '../models/foto.model';

@Injectable({ providedIn: 'root' })
export class FotoService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  // GET /api/eventos/{idEvento}/fotos (público)
  listar(idEvento: number): Observable<Foto[]> {
    return this.http.get<Foto[]>(`${this.url}/eventos/${idEvento}/fotos`);
  }

  // POST /api/eventos/{idEvento}/fotos (multipart, campo "archivo")
  // Con FormData no se pone Content-Type: el navegador lo arma solo
  subir(idEvento: number, archivo: File): Observable<Foto> {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return this.http.post<Foto>(`${this.url}/eventos/${idEvento}/fotos`, datos);
  }

  // DELETE /api/fotos/{idFoto} (quien la subió o la organizadora)
  borrar(idFoto: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/fotos/${idFoto}`);
  }
}
