import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { LocalidadService } from '../../../core/services/localidad.service';
import { Localidad } from '../../../core/models/localidad.model';
import { leerError } from '../../../core/utils/api-error.util';
import { ModalConfirmacion } from '../../../shared/components/modal-confirmacion/modal-confirmacion';
import { ErrorCampo } from '../../../shared/components/error-campo/error-campo';
import { Paginador } from '../../../shared/components/paginador/paginador';

// Pantalla 13: Gestión de localidades (solo ORGANIZADOR, lo controla rolGuard en la ruta)
@Component({
  selector: 'app-localidades',
  imports: [FormsModule, ModalConfirmacion, ErrorCampo, Paginador],
  templateUrl: './localidades.html',
  styleUrl: './localidades.css',
})
export class Localidades implements OnInit {
  private readonly localidadService = inject(LocalidadService);

  // Mismo patrón que el backend (LocalidadDTO.NOMBRE_VALIDO): letras, números, espacios y . ' - ( ) °
  // Así pasan nombres oficiales como "25 de Mayo", "José C. Paz" u "O'Higgins". Tiene que tener al menos una letra.
  readonly nombreValido = "^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\\s.'’()°\\-]+$";
  readonly porPagina = 20;

  // Lista
  readonly localidades = signal<Localidad[]>([]);
  readonly cargando = signal(true);
  readonly mensajeError = signal('');
  readonly mensajeOk = signal('');

  // Búsqueda y paginado (son más de 850)
  readonly busqueda = signal('');
  readonly pagina = signal(0);

  // Filtra por localidad o partido, sin importar tildes ni mayúsculas
  readonly filtradas = computed(() => {
    const texto = this.normalizar(this.busqueda());
    if (!texto) return this.localidades();
    return this.localidades().filter(
      (l) => this.normalizar(l.nombreLocalidad).includes(texto) || this.normalizar(l.partido ?? '').includes(texto),
    );
  });
  readonly totalPaginas = computed(() => Math.ceil(this.filtradas().length / this.porPagina));
  readonly visibles = computed(() => {
    const desde = this.pagina() * this.porPagina;
    return this.filtradas().slice(desde, desde + this.porPagina);
  });

  // Formulario de alta / edición
  readonly formAbierto = signal(false);
  readonly editando = signal<Localidad | null>(null);
  datos: Localidad = { nombreLocalidad: '', provinciaLocalidad: 'Buenos Aires', partido: '' };
  readonly guardando = signal(false);
  readonly errorForm = signal('');
  readonly errores = signal<Record<string, string>>({});

  // Eliminación (con modal de confirmación)
  readonly aEliminar = signal<Localidad | null>(null);
  readonly eliminando = signal(false);
  readonly errorEliminar = signal<string | null>(null);
  readonly mensajeEliminar = computed(() => {
    const l = this.aEliminar();
    return l ? `Se va a eliminar ${l.nombreLocalidad} (${l.partido ?? l.provinciaLocalidad}). Esta acción no se puede deshacer.` : '';
  });

  ngOnInit(): void {
    this.cargar();
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.pagina.set(0);
  }

  irAPagina(n: number): void {
    this.pagina.set(n);
  }

  // GET /api/localidades, ordenadas por nombre y después por partido
  cargar(): void {
    this.cargando.set(true);
    this.mensajeError.set('');
    this.localidadService.listar().subscribe({
      next: (lista) => {
        this.localidades.set(this.ordenar(lista));
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.mensajeError.set(leerError(err).mensaje);
        this.cargando.set(false);
      },
    });
  }

  nueva(): void {
    this.editando.set(null);
    this.datos = { nombreLocalidad: '', provinciaLocalidad: 'Buenos Aires', partido: '' };
    this.abrirFormulario();
  }

  editar(localidad: Localidad): void {
    this.editando.set(localidad);
    this.datos = {
      nombreLocalidad: localidad.nombreLocalidad,
      provinciaLocalidad: localidad.provinciaLocalidad,
      partido: localidad.partido ?? '',
    };
    this.abrirFormulario();
  }

  cerrarFormulario(): void {
    this.formAbierto.set(false);
    this.editando.set(null);
  }

  // POST o PUT según si se está editando
  guardar(form: NgForm): void {
    if (form.invalid) return; // los mensajes aparecen porque form.submitted pasa a true

    // El backend también lo controla; acá se avisa antes de mandar el pedido.
    // Se ignoran tildes, mayúsculas y espacios de más ("Junin" y "Junín" son la misma).
    if (this.estaRepetida()) {
      this.errorForm.set('Ya existe esa localidad en ese partido');
      return;
    }

    this.guardando.set(true);
    this.errorForm.set('');
    this.errores.set({});
    this.mensajeOk.set('');

    const datos: Localidad = {
      nombreLocalidad: this.datos.nombreLocalidad.trim(),
      provinciaLocalidad: this.datos.provinciaLocalidad.trim(),
      partido: (this.datos.partido ?? '').trim(),
    };
    const editando = this.editando();
    const pedido = editando?.idLocalidad != null
      ? this.localidadService.actualizar(editando.idLocalidad, datos)
      : this.localidadService.crear(datos);

    pedido.subscribe({
      next: (guardada) => {
        const resto = this.localidades().filter((l) => l.idLocalidad !== guardada.idLocalidad);
        this.localidades.set(this.ordenar([...resto, guardada]));
        this.mensajeOk.set(editando ? 'Localidad actualizada.' : 'Localidad agregada.');
        this.guardando.set(false);
        this.cerrarFormulario();
      },
      error: (err: HttpErrorResponse) => {
        const { mensaje, errores } = leerError(err);
        this.errorForm.set(mensaje); // ej. "Ya existe la localidad Junín en el partido de Junín"
        this.errores.set(errores);
        this.guardando.set(false);
      },
    });
  }

  pedirEliminar(localidad: Localidad): void {
    this.errorEliminar.set(null);
    this.aEliminar.set(localidad);
  }

  cancelarEliminar(): void {
    this.aEliminar.set(null);
  }

  // DELETE /api/localidades/{id}. Si tiene usuarios o eventos, el backend no deja y se muestra su mensaje en el modal
  eliminar(): void {
    const localidad = this.aEliminar();
    if (localidad?.idLocalidad == null) return;

    this.eliminando.set(true);
    this.errorEliminar.set(null);
    this.mensajeOk.set('');

    this.localidadService.eliminar(localidad.idLocalidad).subscribe({
      next: () => {
        this.localidades.set(this.localidades().filter((l) => l.idLocalidad !== localidad.idLocalidad));
        this.mensajeOk.set('Localidad eliminada.');
        this.eliminando.set(false);
        this.aEliminar.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.errorEliminar.set(leerError(err).mensaje);
        this.eliminando.set(false);
      },
    });
  }

  private abrirFormulario(): void {
    this.errorForm.set('');
    this.errores.set({});
    this.mensajeOk.set('');
    this.formAbierto.set(true);
  }

  // true si ya hay otra localidad con el mismo nombre y partido (sin contar la que se está editando).
  // El partido es lo que distingue, por ejemplo, Canning (Esteban Echeverría) de Canning (Ezeiza).
  private estaRepetida(): boolean {
    const id = this.editando()?.idLocalidad;
    const nombre = this.normalizar(this.datos.nombreLocalidad);
    const partido = this.normalizar(this.datos.partido ?? '');
    return this.localidades().some(
      (l) =>
        l.idLocalidad !== id &&
        this.normalizar(l.nombreLocalidad) === nombre &&
        this.normalizar(l.partido ?? '') === partido,
    );
  }

  // "  Junín " -> "junin" (sin tildes, en minúscula y sin espacios de más)
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  private ordenar(lista: Localidad[]): Localidad[] {
    return [...lista].sort(
      (a, b) =>
        a.nombreLocalidad.localeCompare(b.nombreLocalidad, 'es') ||
        (a.partido ?? '').localeCompare(b.partido ?? '', 'es'),
    );
  }
}