import { EstadoPago, Stand } from '../../core/models/stand.model';

// Un stand sin dato de pago se trata como "sin pago"
export function estadoPagoDe(stand: Stand): EstadoPago {
  return stand.estadoPago ?? 'SIN_PAGO';
}

// Segundos que faltan hasta la fecha límite de pago (0 si ya pasó o no hay fecha)
export function segundosRestantes(reservadoHasta: string | null | undefined, ahora: number): number {
  if (!reservadoHasta) return 0;
  const limite = new Date(reservadoHasta).getTime();
  if (Number.isNaN(limite)) return 0;
  return Math.max(0, Math.floor((limite - ahora) / 1000));
}

// 125 -> "02:05"
export function formatoCuentaRegresiva(segundos: number): string {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
}