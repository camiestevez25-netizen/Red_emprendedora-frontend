import { Component, computed, effect, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Localidad } from '../../../core/models/localidad.model';

// Buscador de localidad reutilizable. Reemplaza al <select> cuando hay muchas localidades (son más de 850).
// Se usa igual que un select con ngModel: el valor es el idLocalidad elegido (number | null).
// Uso:
// <app-buscador-localidad id="idLocalidad" name="idLocalidad" [(ngModel)]="datos.idLocalidad"
//                         #localidad="ngModel" required [localidades]="localidades()" />
// En filtros (Explorá ferias) se puede agregar textoTodas="Todas las localidades".
@Component({
  selector: 'app-buscador-localidad',
  imports: [],
  templateUrl: './buscador-localidad.html',
  styleUrl: './buscador-localidad.css',
  providers: [
    // Le avisa a Angular que este componente funciona con ngModel, como un input o un select
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => BuscadorLocalidad), multi: true },
  ],
  host: {
    // el id y el aria-label se pasan al input de adentro (así funciona el <label for>)
    '[attr.id]': 'null',
    '[attr.aria-label]': 'null',
  },
})
export class BuscadorLocalidad implements ControlValueAccessor {
  readonly localidades = input.required<Localidad[]>();
  readonly id = input('');
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' }); // si no hay <label for>
  readonly placeholder = input('Escribí para buscar tu localidad');
  readonly textoTodas = input<string | null>(null); // opción que devuelve null (para filtros)

  readonly maxSugerencias = 8;

  // Estado interno
  readonly texto = signal(''); // lo que está escrito en el campo
  readonly valor = signal<number | null>(null); // idLocalidad elegido
  readonly abierto = signal(false);
  readonly activo = signal(0); // sugerencia marcada con las flechas
  readonly deshabilitado = signal(false);

  // Funciones que nos pasa Angular (ngModel) para avisarle de los cambios
  private onChange: (valor: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  // Hasta 8 sugerencias: primero las que empiezan con lo escrito, después las que lo contienen.
  // Se compara sin tildes ni mayúsculas, por localidad o por partido.
  readonly sugerencias = computed(() => {
    const buscado = this.normalizar(this.texto());
    const lista = this.localidades();
    if (!buscado) return lista.slice(0, this.maxSugerencias);

    const empiezan: Localidad[] = [];
    const contienen: Localidad[] = [];
    for (const l of lista) {
      const nombre = this.normalizar(l.nombreLocalidad);
      if (nombre.startsWith(buscado)) empiezan.push(l);
      else if (nombre.includes(buscado) || this.normalizar(l.partido ?? '').includes(buscado)) contienen.push(l);
      if (empiezan.length >= this.maxSugerencias) break;
    }
    return [...empiezan, ...contienen].slice(0, this.maxSugerencias);
  });

  // Opciones que se muestran: "Todas" (si corresponde) + las sugerencias. null = "Todas"
  readonly opciones = computed<(Localidad | null)[]>(() =>
    this.textoTodas() ? [null, ...this.sugerencias()] : this.sugerencias(),
  );

  constructor() {
    // Si las localidades llegan después que el valor (se cargan del backend), muestra el nombre igual
    effect(() => {
      this.localidades();
      if (!this.abierto()) this.texto.set(this.etiquetaDe(this.valor()));
    });
  }

  // ---- ControlValueAccessor: lo usa ngModel ----
  writeValue(valor: number | null): void {
    this.valor.set(valor ?? null);
    this.texto.set(this.etiquetaDe(valor ?? null));
  }
  registerOnChange(fn: (valor: number | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  // ---- Eventos del campo ----
  escribir(texto: string): void {
    this.texto.set(texto);
    // Si escribió algo, queda marcada la primera localidad (no "Todas")
    this.activo.set(this.textoTodas() && texto.trim() ? 1 : 0);
    this.abierto.set(true);
  }

  abrir(): void {
    if (this.abierto()) return;
    this.activo.set(0);
    this.abierto.set(true);
  }

  // Al salir del campo (o con Escape):
  // - si lo dejó vacío, ya no hay localidad elegida (null)
  // - si escribió algo pero no eligió, vuelve a mostrar la que estaba elegida
  salir(): void {
    this.abierto.set(false);
    if (this.texto().trim() === '' && this.valor() !== null) this.cambiarValor(null);
    this.texto.set(this.etiquetaDe(this.valor()));
    this.onTouched();
  }

  teclado(evento: KeyboardEvent): void {
    const total = this.opciones().length;
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (!this.abierto()) this.abierto.set(true);
      else this.activo.set((this.activo() + 1) % Math.max(total, 1));
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.activo.set((this.activo() - 1 + total) % Math.max(total, 1));
    } else if (evento.key === 'Enter' && this.abierto() && total > 0) {
      evento.preventDefault(); // que no se envíe el formulario
      this.elegir(this.opciones()[this.activo()]);
    } else if (evento.key === 'Escape' && this.abierto()) {
      evento.preventDefault();
      this.salir();
    }
  }

  elegir(localidad: Localidad | null): void {
    this.cambiarValor(localidad?.idLocalidad ?? null);
    this.texto.set(this.etiquetaDe(this.valor()));
    this.abierto.set(false);
  }

  // "Canning, Ezeiza". Si no tiene partido (localidades viejas), muestra la provincia
  etiqueta(l: Localidad): string {
    return `${l.nombreLocalidad}, ${l.partido ?? l.provinciaLocalidad}`;
  }

  idOpcion(indice: number): string {
    return `${this.id() || 'localidad'}-opcion-${indice}`;
  }

  private cambiarValor(valor: number | null): void {
    this.valor.set(valor);
    this.onChange(valor);
  }

  private etiquetaDe(valor: number | null): string {
    if (valor === null) return '';
    const l = this.localidades().find((x) => x.idLocalidad === valor);
    return l ? this.etiqueta(l) : '';
  }

  // "  Junín " -> "junin" (igual que en Localidades)
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }
}