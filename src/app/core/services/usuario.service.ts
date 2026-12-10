import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ContactoOrganizador, UsuarioRequest, UsuarioResponse } from '../models/usuario.model';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  // Registro (público)
  crear(usuario: UsuarioRequest): Observable<UsuarioResponse> {
    return this.http.post<UsuarioResponse>(this.url, usuario);
  }

  // Solo la propia cuenta (Perfil): los datos completos no se le muestran a los otros usuarios
  obtener(id: number): Observable<UsuarioResponse> {
    return this.http.get<UsuarioResponse>(`${this.url}/${id}`);
  }

  // Nombre y teléfono de un/a organizador/a (con sesión). 404 si no es organizador/a
  obtenerContacto(id: number): Observable<ContactoOrganizador> {
    return this.http.get<ContactoOrganizador>(`${this.url}/${id}/contacto`);
  }

  // Solo la propia cuenta. Hay que reenviar roles e idLocalidad; la contraseña es opcional
  actualizar(id: number, usuario: UsuarioRequest): Observable<UsuarioResponse> {
    return this.http.put<UsuarioResponse>(`${this.url}/${id}`, usuario);
  }

  // Solo la propia cuenta (204 sin cuerpo)
  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}