// Mapa de stands: una grilla de celdas de 3 x 3 m.
// Lo comparten el editor (Crear/Editar feria) y la vista (Detalle y Gestión de stands).

export type TipoCelda = 'STAND' | 'PASILLO' | 'BANOS' | 'PATIO_COMIDAS' | 'ESCENARIO' | 'ENTRADA';

// Nombre para mostrar de cada tipo (el mismo que usa el backend)
export const NOMBRE_TIPO_CELDA: Record<TipoCelda, string> = {
  STAND: 'Stand',
  PASILLO: 'Pasillo',
  BANOS: 'Baños',
  PATIO_COMIDAS: 'Patio de comidas',
  ESCENARIO: 'Escenario',
  ENTRADA: 'Entrada',
};

// Una celda de GET /api/eventos/{id}/mapa.
// Los datos del stand vienen solo en las celdas STAND; nombreEspacio, solo en las demás.
export interface CeldaMapa {
  fila: number; // empieza en 1
  columna: number; // empieza en 1
  tipo: TipoCelda;
  idStand?: number;
  numeroStand?: number;
  estadoStand?: boolean; // true = Disponible, false = Ocupado
  nombreEspacio?: string;
}

// GET /api/eventos/{id}/mapa (público)
export interface Mapa {
  filas: number;
  columnas: number;
  aEscala: boolean; // false: feria creada antes del mapa, se muestra en una grilla simple
  celdas: CeldaMapa[];
}

// Celda que se manda al crear o editar la feria: solo las que NO son stands
export interface CeldaRequest {
  fila: number;
  columna: number;
  tipo: Exclude<TipoCelda, 'STAND'>;
}

// Diseño del mapa en POST/PUT /api/eventos. Las celdas que no se mandan son stands
export interface MapaRequest {
  filas: number; // 1 a 20
  columnas: number; // 1 a 20
  celdas: CeldaRequest[];
}