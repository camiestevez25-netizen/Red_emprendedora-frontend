import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LocalidadService } from '../../../core/services/localidad.service';
import { EventoService } from '../../../core/services/evento.service';
import { AuthService } from '../../../core/services/auth.service';
import { Evento, EventoRequest, EventoUpdate } from '../../../core/models/evento.model';
import { Mapa, MapaRequest } from '../../../core/models/mapa.model';
import { Localidad } from '../../../core/models/localidad.model';
import { leerError } from '../../../core/utils/api-error.util';
import { BadgeEstado } from '../../../shared/components/badge-estado/badge-estado';
import { ErrorCampo } from '../../../shared/components/error-campo/error-campo';
import { CancelarFeria } from '../../../shared/components/cancelar-feria/cancelar-feria';
import { StandService } from '../../../core/services/stand.service';
import { EditorMapa } from './editor-mapa/editor-mapa';

// Lo que se carga en los campos. Localidad y precio del stand arrancan vacíos
interface DatosFeria {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  precioEntrada: number | null;
  precioStand: number | null;
  idLocalidad: number | null;
  cupoPorRubro: number;
}

// Igual que el backend: si la organizadora no lo cambia, cada rubro puede obtener hasta 3 stands
const CUPO_POR_DEFECTO = 3;

@Component({
  selector: 'app-feria-form',
  imports: [FormsModule, RouterLink, BadgeEstado, ErrorCampo, CancelarFeria, EditorMapa],
  templateUrl: './feria-form.html',
  styleUrl: './feria-form.css',
})
export class FeriaForm {
  private readonly eventoService = inject(EventoService);
  private readonly auth = inject(AuthService);
  private readonly localidadService = inject(LocalidadService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly standService = inject(StandService);

  // /organizador/ferias/nueva -> null ; /organizador/ferias/7/editar -> 7
  readonly id = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly esEdicion = this.id !== null;

  datos: DatosFeria = {
    nombre: '',
    fechaInicio: '',
    fechaFin: '',
    precioEntrada: null,
    precioStand: null,
    cupoPorRubro: CUPO_POR_DEFECTO,
    idLocalidad: null,
  };

  readonly evento = signal<Evento | null>(null); // la feria original (solo al editar)
  readonly mapaGuardado = signal<Mapa | null>(null); // el mapa original (solo al editar)
  readonly mapa = signal<MapaRequest | null>(null); // el diseño actual del editor
  readonly localidades = signal<Localidad[]>([]);
  readonly cargando = signal(this.esEdicion);
  readonly guardando = signal(false);
  readonly mensajeError = signal('');
  readonly mensajeOk = signal('');
  readonly errores = signal<Record<string, string>>({});
  readonly modalCancelar = signal(false);
  readonly ocupados = signal(0);

  // Con stands reservados el backend no deja cambiar el mapa
  readonly mapaBloqueado = computed(() => this.ocupados() > 0);

  // Feria creada antes del mapa: el editor arranca con la propuesta automática
  readonly feriaSinMapa = computed(() => this.mapaGuardado()?.aEscala === false);

  // Si todas las celdas son baños, pasillos, etc., no queda ningún stand
  readonly sinStands = computed(() => {
    const m = this.mapa();
    return m !== null && m.celdas.length === m.filas * m.columnas;
  });

  // Al editar una feria vieja que nunca tuvo precio de stand, no se obliga a ponerle uno
  readonly precioStandObligatorio = computed(() => !this.esEdicion || this.evento()?.precioStand != null);

  readonly cancelada = computed(() => this.evento()?.estado === 'Cancelado');
  readonly noEsMia = computed(() => {
    const e = this.evento();
    return e !== null && e.idUsuario !== this.auth.usuarioActual()?.idUsuario;
  });
  readonly soloLectura = computed(() => this.cancelada() || this.noEsMia());

  // El primer diseño que avisa el editor (el guardado o la propuesta), para saber si se cambió
  private mapaOriginal: string | null = null;

  constructor() {
    this.cargarLocalidades();
    if (this.esEdicion) this.cargarEvento();
  }

  cambiarMapa(mapa: MapaRequest): void {
    this.mapa.set(mapa);
    if (this.mapaOriginal === null) this.mapaOriginal = JSON.stringify(mapa);
  }

  guardar(form: NgForm): void {
    this.mensajeError.set('');
    this.mensajeOk.set('');
    this.errores.set({});
    if (form.invalid || this.soloLectura() || this.sinStands()) return;

    // El input de fecha da "2026-04-12": se puede comparar como texto
    if (this.datos.fechaFin < this.datos.fechaInicio) {
      this.errores.set({ fechaFin: 'La fecha de fin no puede ser anterior a la de inicio' });
      return;
    }

    const cuerpo: EventoRequest = {
      nombre: this.datos.nombre.trim(),
      fechaInicio: this.datos.fechaInicio,
      fechaFin: this.datos.fechaFin,
      precioEntrada: this.datos.precioEntrada ?? null, // vacío = el backend lo pone en 0 (gratuita)
      precioStand: this.datos.precioStand!,
      mapa: this.mapa()!,
      idLocalidad: this.datos.idLocalidad!,
      cupoPorRubro: this.datos.cupoPorRubro!,
    };

    this.guardando.set(true);
    if (this.esEdicion) {
      this.eventoService.actualizar(this.id!, this.soloCambios(cuerpo)).subscribe({
        next: (actualizado) => {
          this.evento.set(actualizado);
          this.mapaOriginal = JSON.stringify(cuerpo.mapa); // lo guardado pasa a ser el original
          this.guardando.set(false);
          this.mensajeOk.set('Los cambios se guardaron');
        },
        error: (err: HttpErrorResponse) => this.mostrarError(err),
      });
    } else {
      this.eventoService.crear(cuerpo).subscribe({
        // Los stands ya se crearon con el mapa: se va a verlos
        next: (creada) => this.router.navigate(['/organizador/ferias', creada.id, 'stands']),
        error: (err: HttpErrorResponse) => this.mostrarError(err),
      });
    }
  }

  // Trae la feria y su mapa. El editor aparece recién cuando están los dos
  private cargarEvento(): void {
    this.eventoService.obtener(this.id!).subscribe({
      next: (e) => {
        this.datos = {
          nombre: e.nombre,
          fechaInicio: e.fechaInicio,
          fechaFin: e.fechaFin,
          precioEntrada: e.precioEntrada,
          precioStand: e.precioStand ?? null,
          cupoPorRubro: e.cupoPorRubro ?? CUPO_POR_DEFECTO,
          idLocalidad: e.idLocalidad,
        };
        this.evento.set(e);
        this.contarOcupados();
        this.eventoService.obtenerMapa(this.id!).subscribe({
          next: (m) => {
            this.mapaGuardado.set(m);
            this.cargando.set(false);
          },
          error: (err: HttpErrorResponse) => this.errorAlCargar(err),
        });
      },
      error: (err: HttpErrorResponse) => this.errorAlCargar(err),
    });
  }

  private errorAlCargar(err: HttpErrorResponse): void {
    this.cargando.set(false);
    this.mensajeError.set(leerError(err).mensaje);
  }

  // GET /stands/evento/{id}/contar-ocupados
  private contarOcupados(): void {
    this.standService.contarOcupados(this.id!).subscribe({
      next: (n) => this.ocupados.set(n),
    });
  }

  private cargarLocalidades(): void {
    this.localidadService.listar().subscribe({
      next: (lista) => this.localidades.set(lista),
      error: (err: HttpErrorResponse) => this.mensajeError.set(leerError(err).mensaje),
    });
  }

  // En el PUT se manda solo lo que cambió respecto de la feria original.
  // El mapa va solo si se tocó: si no, el backend no regenera los stands
  private soloCambios(cuerpo: EventoRequest): EventoUpdate {
    const original = this.evento()!;
    const cambios: EventoUpdate = {};
    if (cuerpo.nombre !== original.nombre) cambios.nombre = cuerpo.nombre;
    if (cuerpo.fechaInicio !== original.fechaInicio) cambios.fechaInicio = cuerpo.fechaInicio;
    if (cuerpo.fechaFin !== original.fechaFin) cambios.fechaFin = cuerpo.fechaFin;
    if (cuerpo.precioEntrada !== original.precioEntrada) cambios.precioEntrada = cuerpo.precioEntrada ?? 0;
    if (cuerpo.precioStand != null && cuerpo.precioStand !== original.precioStand) {
      cambios.precioStand = cuerpo.precioStand;
    }
    if (!this.mapaBloqueado() && JSON.stringify(cuerpo.mapa) !== this.mapaOriginal) cambios.mapa = cuerpo.mapa;
    if (cuerpo.cupoPorRubro !== (original.cupoPorRubro ?? CUPO_POR_DEFECTO)) cambios.cupoPorRubro = cuerpo.cupoPorRubro;
    if (cuerpo.idLocalidad !== original.idLocalidad) cambios.idLocalidad = cuerpo.idLocalidad;
    return cambios;
  }

  private mostrarError(err: HttpErrorResponse): void {
    this.guardando.set(false);
    const { mensaje, errores } = leerError(err);
    this.mensajeError.set(mensaje);
    this.errores.set(errores);
  }

  // Si la feria quedó Cancelada, se recarga y el formulario pasa a solo lectura.
  // Si se eliminó, ya no existe: se vuelve al panel.
  feriaCancelada(mensaje: string): void {
    this.modalCancelar.set(false);
    this.eventoService.obtener(this.id!).subscribe({
      next: (e) => {
        this.evento.set(e);
        this.mensajeOk.set(mensaje);
      },
      error: () => this.router.navigate(['/organizador']),
    });
  }
}