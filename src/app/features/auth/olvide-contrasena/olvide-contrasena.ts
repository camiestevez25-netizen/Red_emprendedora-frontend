import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { leerError } from '../../../core/utils/api-error.util';
import { ErrorCampo } from '../../../shared/components/error-campo/error-campo';

// Pantalla "Olvidé mi contraseña": pide el mail y el backend manda el link.
// Usa los mismos estilos que el Login.
@Component({
  selector: 'app-olvide-contrasena',
  imports: [FormsModule, RouterLink, ErrorCampo],
  templateUrl: './olvide-contrasena.html',
  styleUrl: '../login/login.css',
})
export class OlvideContrasena {
  private readonly auth = inject(AuthService);

  email = '';
  cargando = signal(false);
  enviado = signal(false);
  mensajeError = signal('');
  errores = signal<Record<string, string>>({});

  enviar(): void {
    this.mensajeError.set('');
    this.errores.set({});
    this.cargando.set(true);

    this.auth.olvideContrasena({ email: this.email.trim() }).subscribe({
      next: () => {
        this.cargando.set(false);
        // El backend responde igual exista o no el mail: siempre mostramos el mismo aviso
        this.enviado.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        const error = leerError(err);
        this.mensajeError.set(error.mensaje);
        this.errores.set(error.errores);
      },
    });
  }

  // "Mandar de nuevo": vuelve al formulario con el mismo mail cargado
  volverAEnviar(): void {
    this.enviado.set(false);
  }
}