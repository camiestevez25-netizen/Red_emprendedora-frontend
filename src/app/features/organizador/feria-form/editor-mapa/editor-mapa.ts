import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
    CeldaRequest,
    Mapa,
    MapaRequest,
    NOMBRE_TIPO_CELDA,
    TipoCelda,
} from '../../../../core/models/mapa.model';

// Cada celda del mapa mide 3 x 3 m. El backend acepta hasta 20 x 20 celdas.
export const METROS_LADO_CELDA = 3;
export const MAXIMO_CELDAS = 20;

// Propuesta automática: dos filas de stands y una de pasillo, y así sucesivamente.
export function propuestaAutomatica(filas: number, columnas: number): TipoCelda[][] {
    return Array.from({ length: filas }, (_, fila) => 
      Array.from({ length: columnas }, (): TipoCelda => (fila % 3 === 2 ? 'PASILLO' : 'STAND')),
    );
}

// Lo que se ve dentro de cada celda que no es stand (los stands muestran su número)
const ABREVIATURA: Record<TipoCelda, string> = {
  STAND: '',
  PASILLO: '',
  BANOS: 'B',
  PATIO_COMIDAS: 'PC',
  ESCENARIO: 'Esc',
  ENTRADA: 'Ent',
};

// Editor del mapa de stands para Crear/Editar feria.
// La organizadora elige el tamaño, un tipo de la paleta y hace clic en las celdas.
// Cada cambio se avisa con (cambio): el diseño listo para mandar al backend.
// Uso:
// <app-editor-mapa [inicial]="mapaGuardado()" [bloqueado]="tieneReservas()" (cambio)="mapa = $event" />
@Component({
  selector: 'app-editor-mapa',
  imports: [FormsModule],
  templateUrl: './editor-mapa.html',
  styleUrl: './editor-mapa.css',
  host: { '(window:pointerup)': 'terminarDePintar()' },
})
export class EditorMapa {
  // Mapa guardado de la feria (al editar). Si no hay, arranca con la propuesta automática
  readonly inicial = input<Mapa | null>(null);
  // Con stands reservados el backend no deja cambiar el mapa
  readonly bloqueado = input(false);

  readonly cambio = output<MapaRequest>();

  readonly tipos: TipoCelda[] = ['STAND', 'PASILLO', 'BANOS', 'PATIO_COMIDAS', 'ESCENARIO', 'ENTRADA'];
  readonly nombres = NOMBRE_TIPO_CELDA;
  readonly abreviaturas = ABREVIATURA;
  readonly maximo = MAXIMO_CELDAS;

  readonly grilla = signal<TipoCelda[][]>(propuestaAutomatica(4, 6));
  readonly tipoElegido = signal<TipoCelda>('PASILLO');
  readonly avisoMedidas = signal('');

  // Ayuda opcional: si sabe las medidas, se calculan filas y columnas
  ancho: number | null = null;
  largo: number | null = null;

  readonly filas = computed(() => this.grilla().length);
  readonly columnas = computed(() => this.grilla()[0]?.length ?? 0);
  readonly cantidadStands = computed(() => this.grilla().flat().filter((t) => t === 'STAND').length);
  readonly metros = computed(
    () => this.filas() * this.columnas() * METROS_LADO_CELDA * METROS_LADO_CELDA,
  );

  // Número de cada stand en orden de lectura, igual que los numera el backend
  readonly numeros = computed(() => {
    let numero = 0;
    return this.grilla().map((fila) => fila.map((tipo) => (tipo === 'STAND' ? ++numero : null)));
  });

  // Mientras se mantiene apretado el mouse, las celdas que se recorren se pintan
  private pintando = false;

  constructor() {
    // Al recibir el mapa guardado se carga; en los dos casos se avisa el diseño inicial
    effect(() => {
      const mapa = this.inicial();
      untracked(() => {
        if (mapa?.aEscala) {
          this.grilla.set(this.desdeMapa(mapa));
        }
        this.emitir();
      });
    });
  }

  // Se aplica al terminar de escribir (al salir del campo o con Enter), no con cada número:
  // si no, al escribir "20" el "2" achicaría el mapa y se perdería lo diseñado
  cambiarFilas(campo: HTMLInputElement): void {
    this.redimensionar(campo.valueAsNumber, this.columnas());
    campo.value = String(this.filas()); // por si se ajustó a 1-20 o quedó vacío
  }

  cambiarColumnas(campo: HTMLInputElement): void {
    this.redimensionar(this.filas(), campo.valueAsNumber);
    campo.value = String(this.columnas());
  }

  usarMedidas(): void {
    if (!this.ancho || !this.largo || this.ancho < METROS_LADO_CELDA || this.largo < METROS_LADO_CELDA) {
      this.avisoMedidas.set('Ingresá el ancho y el largo, de al menos 3 m cada uno.');
      return;
    }
    const columnas = Math.floor(this.ancho / METROS_LADO_CELDA);
    const filas = Math.floor(this.largo / METROS_LADO_CELDA);
    if (columnas > MAXIMO_CELDAS || filas > MAXIMO_CELDAS) {
      this.avisoMedidas.set(
        `El espacio supera el máximo de ${MAXIMO_CELDAS * METROS_LADO_CELDA} x ${MAXIMO_CELDAS * METROS_LADO_CELDA} m: se ajustó a ${MAXIMO_CELDAS} celdas por lado.`,
      );
    } else {
      this.avisoMedidas.set(`Listo: ${filas} filas x ${columnas} columnas de 3 x 3 m.`);
    }
    this.redimensionar(filas, columnas);
  }

  volverAPropuesta(): void {
    this.grilla.set(propuestaAutomatica(this.filas(), this.columnas()));
    this.emitir();
  }

  pintar(fila: number, columna: number): void {
    const tipo = this.tipoElegido();
    if (this.bloqueado() || this.grilla()[fila][columna] === tipo) return;
    this.grilla.update((grilla) =>
      grilla.map((celdas, f) => (f === fila ? celdas.map((t, c) => (c === columna ? tipo : t)) : celdas)),
    );
    this.emitir();
  }

  // Arrastrar para pintar varias celdas: solo con mouse.
  // En el celular el dedo desliza el mapa y se pinta tocando cada celda.
  empezarAPintar(evento: PointerEvent, fila: number, columna: number): void {
    if (evento.pointerType !== 'mouse' || evento.button !== 0) return;
    this.pintando = true;
    this.pintar(fila, columna);
  }

  seguirPintando(fila: number, columna: number): void {
    if (this.pintando) this.pintar(fila, columna);
  }

  terminarDePintar(): void {
    this.pintando = false;
  }

  // Cambia el tamaño sin perder lo que ya se diseñó. Las celdas nuevas siguen la propuesta automática
  private redimensionar(filas: number, columnas: number): void {
    // valueAsNumber da NaN si el campo quedó vacío
    if (!Number.isFinite(filas) || !Number.isFinite(columnas) || this.bloqueado()) return;
    const nuevasFilas = Math.min(Math.max(Math.trunc(filas), 1), MAXIMO_CELDAS);
    const nuevasColumnas = Math.min(Math.max(Math.trunc(columnas), 1), MAXIMO_CELDAS);
    const anterior = this.grilla();
    this.grilla.set(
      propuestaAutomatica(nuevasFilas, nuevasColumnas).map((celdas, f) =>
        celdas.map((tipo, c) => anterior[f]?.[c] ?? tipo),
      ),
    );
    this.emitir();
  }

  // Del mapa guardado (filas y columnas empiezan en 1) a la grilla (empieza en 0)
  private desdeMapa(mapa: Mapa): TipoCelda[][] {
    const grilla = Array.from({ length: mapa.filas }, () =>
      Array.from({ length: mapa.columnas }, (): TipoCelda => 'STAND'),
    );
    for (const celda of mapa.celdas) {
      grilla[celda.fila - 1][celda.columna - 1] = celda.tipo;
    }
    return grilla;
  }

  // Al backend se mandan solo las celdas que no son stands
  private emitir(): void {
    const celdas: CeldaRequest[] = [];
    this.grilla().forEach((fila, f) =>
      fila.forEach((tipo, c) => {
        if (tipo !== 'STAND') celdas.push({ fila: f + 1, columna: c + 1, tipo });
      }),
    );
    this.cambio.emit({ filas: this.filas(), columnas: this.columnas(), celdas });
  }
}