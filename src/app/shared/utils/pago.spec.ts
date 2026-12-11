import { Stand } from '../../core/models/stand.model';
import { estadoPagoDe, formatoCuentaRegresiva, segundosRestantes } from './pago';

describe('pago utils', () => {
  it('estadoPagoDe usa SIN_PAGO si el stand no trae el dato', () => {
    expect(estadoPagoDe({} as Stand)).toBe('SIN_PAGO');
    expect(estadoPagoDe({ estadoPago: 'PAGADO' } as Stand)).toBe('PAGADO');
  });

  it('segundosRestantes cuenta hasta la fecha límite', () => {
    const ahora = Date.parse('2026-12-10T12:00:00Z');
    expect(segundosRestantes('2026-12-10T12:30:00Z', ahora)).toBe(1800);
  });

  it('segundosRestantes nunca es negativo ni falla sin fecha', () => {
    const ahora = Date.parse('2026-12-10T12:00:00Z');
    expect(segundosRestantes('2026-12-10T11:00:00Z', ahora)).toBe(0);
    expect(segundosRestantes(null, ahora)).toBe(0);
    expect(segundosRestantes('no es una fecha', ahora)).toBe(0);
  });

  it('formatoCuentaRegresiva muestra mm:ss', () => {
    expect(formatoCuentaRegresiva(125)).toBe('02:05');
    expect(formatoCuentaRegresiva(0)).toBe('00:00');
    expect(formatoCuentaRegresiva(1800)).toBe('30:00');
  });
});