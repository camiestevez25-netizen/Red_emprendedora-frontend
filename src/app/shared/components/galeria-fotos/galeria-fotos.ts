import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { FotoService } from '../../../core/services/foto.service';
import { Foto } from '../../../core/models/foto.model';
import { leerError } from '../../../core/utils/api-error.util';
import { ModalConfirmacion } from '../modal-confirmacion/modal-confirmacion';

const MAXIMO_FOTOS = 10;
const TAMANIO_MAXIMO = 5 * 1024 * 1024; // 5 MB, igual que el back
const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];

// Galería de fotos de una feria. Se usa en el Detalle:
// <app-galeria-fotos [idEvento]="feria.id" [idOrganizador]="feria.idUsuario" [puedeSubir]="puedeSubirFotos()" />
@Component({
  selector: 'app-galeria-fotos',
  imports: [ModalConfirmacion],
  templateUrl: './galeria-fotos.html',
  styleUrl: './galeria-fotos.css',
  host: {
    '(document:keydown)': 'teclado($event)',
  },
})
export class GaleriaFotos {
  private readonly fotoService = inject(FotoService);
  private readonly auth = inject(AuthService);

  readonly idEvento = input.required<number>();
  readonly idOrganizador = input<number | null>(null);
  readonly puedeSubir = input(false); // organizadora o emprendedora con stand en la feria

  readonly maximo = MAXIMO_FOTOS;
  readonly fotos = signal<Foto[]>([]);
  readonly cargando = signal(true);
  readonly subiendo = signal(false);
  readonly error = signal('');

  readonly lleno = computed(() => this.fotos().length >= MAXIMO_FOTOS);

  // Foto abierta en grande (índice en la lista) o null
  readonly abierta = signal<number | null>(null);
  readonly fotoAbierta = computed(() => {
    const i = this.abierta();
    return i === null ? null : (this.fotos()[i] ?? null);
  });

  // Borrar (con modal de confirmación)
  readonly aBorrar = signal<Foto | null>(null);
  readonly borrando = signal(false);
  readonly errorBorrar = signal<string | null>(null);

  constructor() {
    // Carga las fotos cuando llega el id de la feria
    effect(() => this.cargar(this.idEvento()));
  }

  // Puede borrar quien la subió o la organizadora de la feria (el back lo vuelve a controlar)
  puedeBorrar(foto: Foto): boolean {
    const usuario = this.auth.usuarioActual();
    return usuario !== null && (foto.idUsuario === usuario.idUsuario || this.idOrganizador() === usuario.idUsuario);
  }

  // Se eligió un archivo: se controla tipo y tamaño antes de mandarlo
  elegirArchivo(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    campo.value = ''; // para poder elegir el mismo archivo otra vez
    if (!archivo) return;

    this.error.set('');
    if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
      this.error.set('La foto tiene que ser JPG, PNG o WebP.');
      return;
    }
    if (archivo.size > TAMANIO_MAXIMO) {
      this.error.set('La foto no puede pesar más de 5 MB.');
      return;
    }

    this.subiendo.set(true);
    this.fotoService.subir(this.idEvento(), archivo).subscribe({
      next: (foto) => {
        this.fotos.update((lista) => [...lista, foto]);
        this.subiendo.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(leerError(err).mensaje);
        this.subiendo.set(false);
      },
    });
  }

  abrir(indice: number): void {
    this.abierta.set(indice);
  }

  cerrar(): void {
    this.abierta.set(null);
  }

  // Siguiente / anterior en la vista grande (da la vuelta)
  mover(paso: number): void {
    const i = this.abierta();
    const total = this.fotos().length;
    if (i === null || total === 0) return;
    this.abierta.set((i + paso + total) % total);
  }

  // Escape cierra y las flechas pasan de foto (solo con la vista grande abierta)
  teclado(evento: KeyboardEvent): void {
    if (this.abierta() === null || this.aBorrar()) return;
    if (evento.key === 'Escape') this.cerrar();
    else if (evento.key === 'ArrowRight') this.mover(1);
    else if (evento.key === 'ArrowLeft') this.mover(-1);
  }

  pedirBorrar(foto: Foto): void {
    this.errorBorrar.set(null);
    this.aBorrar.set(foto);
  }

  cancelarBorrar(): void {
    this.aBorrar.set(null);
  }

  borrar(): void {
    const foto = this.aBorrar();
    if (!foto) return;
    this.borrando.set(true);
    this.errorBorrar.set(null);
    this.fotoService.borrar(foto.idFoto).subscribe({
      next: () => {
        this.fotos.update((lista) => lista.filter((f) => f.idFoto !== foto.idFoto));
        this.borrando.set(false);
        this.aBorrar.set(null);
        this.cerrar();
      },
      error: (err: HttpErrorResponse) => {
        this.errorBorrar.set(leerError(err).mensaje);
        this.borrando.set(false);
      },
    });
  }

  // GET /api/eventos/{id}/fotos
  private cargar(idEvento: number): void {
    this.cargando.set(true);
    this.fotoService.listar(idEvento).subscribe({
      next: (lista) => {
        this.fotos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.fotos.set([]); // si falla, la galería queda vacía y no rompe el Detalle
        this.cargando.set(false);
      },
    });
  }
}
