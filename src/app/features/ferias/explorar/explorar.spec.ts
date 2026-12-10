import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Explorar } from './explorar';
import { EventoService } from '../../../core/services/evento.service';
import { Evento } from '../../../core/models/evento.model';
import { LocalidadService } from '../../../core/services/localidad.service';
import { EventoFiltro } from '../../../core/models/evento.model';

function feria(id: number, nombre: string, fechaInicio: string, estado: Evento['estado'] = 'Activo'): Evento {
  return {
    id, nombre, fechaInicio, fechaFin: fechaInicio, estado,
    precioEntrada: 0, entradaGratuita: true, precioEntradaTexto: 'Entrada gratuita',
    metrosCuadrados: 100, idLocalidad: 1, nombreLocalidad: 'Tandil',
    idUsuario: 1, nombreOrganizador: 'Org',
  };
}

describe('Explorar', () => {
  const lista = [
    feria(1, 'Feria Emprende en Tandil', '2026-04-19'),
    feria(2, 'Feria de Artesanos', '2026-04-12'),
  ];

  let ultimoFiltro: EventoFiltro = {};

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: EventoService,
          useValue: {
            listar: (filtro: EventoFiltro) => {
              ultimoFiltro = filtro;
              return of(lista);
            },
          },
        },
        {
          provide: LocalidadService,
          useValue: { listar: () => of ([{ idLocalidad: 3, nombreLocalidad: 'Tandil', provinciaLocalidad: 'Buenos Aires' }]) },
        },
      ],
    });
  });

  it('filtra por localidad en el backend y limpia los filtros', () => {
    const c = TestBed.createComponent(Explorar).componentInstance;
    expect(c.localidades().length).toBe(1);

    c.cambiarLocalidad(3);
    expect(ultimoFiltro).toEqual({ idLocalidad: 3 });

    c.limpiarFiltros();
    expect(ultimoFiltro).toEqual({});
  });

  it('muestra 9 ferias por página', () => {
    const c = TestBed.createComponent(Explorar).componentInstance;
    c.eventos.set(Array.from({ length: 10 }, (_, i) => feria(i + 1, `Feria ${i + 1}`, `2099-5-${i + 1}`)));
    
    expect(c.totalPaginas()).toBe(2);
    expect(c.visibles().length).toBe(9);
    
    c.pagina.set(1);
    expect(c.visibles().map((e) => e.id)).toEqual([10]);
  });

  it('ordena: primero las próximas, después las que terminaron y al final las canceladas', () => {
    const c = TestBed.createComponent(Explorar).componentInstance;
    c.eventos.set([
      feria(1, 'Cancelada', '2099-3-1', 'Cancelado'),
      feria(2, 'Terminó hace mucho', '2020-1-10'), // el backend viejo la manda Activo: cuenta por fecha
      feria(3, 'Próxima lejana', '2099-9-20'),
      feria(4, 'Terminó hace poco', '2025-11-30', 'Finalizado'),
      feria(5, 'Próxima cercana', '2099-1-5'),
    ]);
    
    expect(c.filtradas().map((e) => e.id)).toEqual([5, 3, 4 , 2 ,1]);
  });
});