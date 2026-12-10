import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { leerError } from '../../../core/utils/api-error.util';
import { ErrorCampo } from '../../../shared/components/error-campo/error-campo';

// Pantalla a la que lleva el link del mail: /restablecer-contrasena?token=...
// Pide la contraseña nueva dos veces y la manda con el token.
@Component({
  selector: 'app-restablecer-contrasena',
  imports: [FormsModule, RouterLink, ErrorCampo],
  templateUrl: './restablecer-contrasena.html',
  styleUrl: '../login/login.css',
})
export class RestablecerContrasena {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  // Si se entra sin token (escribiendo la URL a mano), se muestra el aviso de link inválido
  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';

  contrasenaNueva = '';
  repetirContrasena = '';
  verContrasena = signal(false);

  cargando = signal(false);
  listo = signal(false);
  mensajeError = signal('');
  errores = signal<Record<string, string>>({});

  coinciden(): boolean {
    return this.contrasenaNueva === this.repetirContrasena;
  }

  guardar(): void {
    if (!this.coinciden()) return;

    this.mensajeError.set('');
    this.errores.set({});
    this.cargando.set(true);

    this.auth
      .restablecerContrasena({ token: this.token, contrasenaNueva: this.contrasenaNueva })
      .subscribe({
        next: () => {
          this.cargando.set(false);
          this.listo.set(true);
        },
        error: (err: HttpErrorResponse) => {
          this.cargando.set(false);
          // Ej: "El link para cambiar la contraseña no es válido o ya venció. Pedí uno nuevo."
          const error = leerError(err);
          this.mensajeError.set(error.mensaje);
          this.errores.set(error.errores);
        },
      });
  }
}