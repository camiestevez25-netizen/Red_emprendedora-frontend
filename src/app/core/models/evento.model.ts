import {MapaRequest } from './mapa.model';

export type EstadoEvento = 'Activo' | 'Agotado' | 'Cancelado' | 'Finalizado';

// GET /api/eventos y GET /api/eventos/{id}
export interface Evento {
  id: number;
  nombre: string;
  fechaInicio: string; // "2026-4-12" (formato uuuu-M-d)
  fechaFin: string;
  estado: EstadoEvento;
  precioEntrada: number | null;
  entradaGratuita: boolean;
  precioEntradaTexto: string;
  metrosCuadrados: number; // filas x columnas x 9 (en las ferias viejas, lo que se cargó)

// Opcionales para no romper los datos de prueba de otras pantallas.
// Quedan null en las ferias creadas antes del mapa
  filasMapa?: number | null;
  columnasMapa?: number | null;
  precioStand?: number | null;
  cupoPorRubro?: number; // máximo de stands del mismo rubro (el backend usa 3 si no se cargó)
  idLocalidad: number;
  nombreLocalidad: string;
  idUsuario: number;
  nombreOrganizador: string;
}

// POST /api/eventos
export interface EventoRequest {
  nombre: string; // máx. 50
  fechaInicio: string; // uuuu-M-d
  fechaFin: string;
  precioEntrada: number | null; // >= 0
  precioStand: number; // >= 0, lo que toman todos los stands
  mapa: MapaRequest; // los m2 los calcula el backend con el mapa
  cupoPorRubro: number; // 1 a 100. El rubro "Otro" no tiene límite
  idLocalidad: number;
}

// PUT /api/eventos/{id}: solo se modifica lo que se manda
// precioStand cambia el precio de los stands libres; mapa rediseña la feria (si no hay reservas)
export type EventoUpdate = Partial<EventoRequest>;

// Filtros de GET /api/eventos
export interface EventoFiltro {
  estado?: EstadoEvento;
  idLocalidad?: number;
  idUsuario?: number;
}