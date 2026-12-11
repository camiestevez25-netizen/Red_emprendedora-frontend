// Estado del pago de un stand reservado (viene como texto desde el backend)
export type EstadoPago = 'SIN_PAGO' | 'PENDIENTE' | 'PAGADO' | 'CANCELACION_SOLICITADA';

// GET /api/stands (paginando), GET /api/stands/{id}
export interface Stand {
    idStand: number;
    costoStand: number;
    estadoStand: boolean; // true = Disponible, false= Ocupado
    estadoStandTexto: 'Disponible' | 'Ocupado';
    numeroStand: number;
    idEvento: number;
    nombreEvento: string;
    estadoEvento: string;
    idUsuario: number | null;
    nombreUsuario: string | null;
    nombreEmprendimiento: string | null;
    // Pago con Mercado Pago. reservadoHasta es la fecha límite (ISO) mientras el pago está PENDIENTE
    estadoPago?: EstadoPago;
    reservadoHasta?: string | null;
}

// POST /api/pagos/stand/{idStand}/preferencia
export interface PreferenciaPago {
    idPreferencia: string;
    initPoint: string; // link de Mercado Pago al que se redirige a la usuaria
    sandboxInitPoint: string;
}

// GET /api/pagos/verificar?payment_id=
export interface ResultadoPago {
    estadoMp: string; // approved, pending, in_process, rejected…
    stand: Stand;
}

// GET /api/stands/evento/{idEvento}/cupos (solo rubros que ya tienen reservas)
export interface CupoRubro {
    rubro: string;
    ocupados: number;
    cupo: number;
    disponibles: number;
}

export interface CuposEvento {
    cupoPorRubro: number;
    rubros: CupoRubro[];
}

// POST /api/stands y PUT /api/stands/{id}
export interface StandRequest {
    costoStand: number; // > 0
    numeroStand: number; // >= 1
    idEvento: number;
}

// Filtros de GET /api/stands (más page, size y sort)
export interface StandFiltro {
    idEvento?: number;
    estadoStand?: boolean;
    numeroStand?: number;
    nombreEvento?: string;
    idUsuario?: number;
}