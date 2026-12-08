import { TestBed } from '@angular/core/testing';
import { EditorMapa, propuestaAutomatica } from './editor-mapa';
import { Mapa, MapaRequest } from '../../../../core/models/mapa.model';

describe('EditorMapa', () => {
  function crear(opciones: { inicial?: Mapa | null; bloqueado?: boolean } = {}) {
    const fixture = TestBed.createComponent(EditorMapa);
    const emitidos: MapaRequest[] = [];
    fixture.componentInstance.cambio.subscribe((m) => emitidos.push(m));
    fixture.componentRef.setInput('inicial', opciones.inicial ?? null);
    fixture.componentRef.setInput('bloqueado', opciones.bloqueado ?? false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const ultimo = () => emitidos[emitidos.length - 1];
    const celda = (fila: number, columna: number) =>
      el.querySelector<HTMLButtonElement>(`[aria-label^="Fila ${fila}, columna ${columna}:"]`)!;
    const opcion = (texto: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('.paleta-opcion')).find((b) =>
        b.textContent?.includes(texto),
      )!;
    // Escribe en un campo y sale de él (el tamaño se aplica en el evento change)
    const escribir = (id: string, valor: string) => {
      const campo = el.querySelector<HTMLInputElement>('#' + id)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      return campo;
    };
    return { fixture, el, emitidos, ultimo, celda, opcion, escribir };
  }

  it('la propuesta automática pone una fila de pasillo cada dos de stands', () => {
    const grilla = propuestaAutomatica(5, 2);
    expect(grilla.map((fila) => fila[0])).toEqual(['STAND', 'STAND', 'PASILLO', 'STAND', 'STAND']);
  });

  it('sin mapa guardado arranca con la propuesta de 4 x 6 y la avisa', () => {
    const { el, ultimo } = crear();
    expect(ultimo().filas).toBe(4);
    expect(ultimo().columnas).toBe(6);
    expect(ultimo().celdas.length).toBe(6);
    expect(ultimo().celdas.every((c) => c.fila === 3 && c.tipo === 'PASILLO')).toBe(true);
    expect(el.querySelector('.resumen strong')?.textContent).toContain('18 stands');
  });

  it('al hacer clic pinta la celda con el tipo elegido y renumera los stands', () => {
    const { fixture, ultimo, celda, opcion } = crear();
    opcion('Baños').click();
    celda(1, 1).click();
    fixture.detectChanges();

    expect(ultimo().celdas).toContainEqual({ fila: 1, columna: 1, tipo: 'BANOS' });
    expect(celda(1, 1).textContent?.trim()).toBe('B');
    expect(celda(1, 2).textContent?.trim()).toBe('1');
  });

  it('al cambiar el tamaño conserva lo diseñado', () => {
    const { ultimo, celda, opcion, escribir } = crear();
    opcion('Escenario').click();
    celda(1, 1).click();
    escribir('mapa-filas', '6');

    expect(ultimo().filas).toBe(6);
    expect(ultimo().celdas).toContainEqual({ fila: 1, columna: 1, tipo: 'ESCENARIO' });
    // La fila 3 ya era pasillo y la fila 6 (nueva) sigue la propuesta
    expect(ultimo().celdas.filter((c) => c.tipo === 'PASILLO').length).toBe(12);
  });

  it('no deja pasar de 20 filas o columnas', () => {
    const { ultimo, escribir } = crear();
    const campo = escribir('mapa-columnas', '35');
    expect(ultimo().columnas).toBe(20);
    expect(campo.value).toBe('20');
  });

  it('si el campo queda vacío mantiene el tamaño anterior', () => {
    const { ultimo, escribir } = crear();
    const campo = escribir('mapa-filas', '');
    expect(ultimo().filas).toBe(4);
    expect(campo.value).toBe('4');
  });

  it('calcula filas y columnas a partir de las medidas', () => {
    const { fixture, ultimo } = crear();
    fixture.componentInstance.ancho = 18;
    fixture.componentInstance.largo = 15;
    fixture.componentInstance.usarMedidas();
    expect(ultimo().columnas).toBe(6);
    expect(ultimo().filas).toBe(5);
  });

  it('carga el mapa guardado de la feria', () => {
    const { ultimo } = crear({
      inicial: {
        filas: 2,
        columnas: 2,
        aEscala: true,
        celdas: [
          { fila: 1, columna: 1, tipo: 'STAND', idStand: 1, numeroStand: 1, estadoStand: true },
          { fila: 1, columna: 2, tipo: 'ENTRADA', nombreEspacio: 'Entrada' },
          { fila: 2, columna: 1, tipo: 'STAND', idStand: 2, numeroStand: 2, estadoStand: true },
          { fila: 2, columna: 2, tipo: 'STAND', idStand: 3, numeroStand: 3, estadoStand: true },
        ],
      },
    });
    expect(ultimo()).toEqual({ filas: 2, columnas: 2, celdas: [{ fila: 1, columna: 2, tipo: 'ENTRADA' }] });
  });

  it('bloqueado no deja cambiar nada', () => {
    const { el, emitidos, celda } = crear({ bloqueado: true });
    const antes = emitidos.length;
    expect(celda(1, 1).disabled).toBe(true);
    expect(el.querySelector('.alert-warning')).not.toBeNull();
    celda(1, 1).click();
    expect(emitidos.length).toBe(antes);
  });
});