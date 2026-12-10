import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { NgForm } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeriaForm } from './feria-form';
import { AuthService } from '../../../core/services/auth.service';
import { EventoService } from '../../../core/services/evento.service';
import { LocalidadService } from '../../../core/services/localidad.service';
import { StandService } from '../../../core/services/stand.service';
import { Evento, EventoRequest, EventoUpdate } from '../../../core/models/evento.model';
import { Mapa } from '../../../core/models/mapa.model';

describe('FeriaForm', () => {
  const feria = {
    id: 7,
    nombre: 'Feria de primavera',
    fechaInicio: '2099-10-1',
    fechaFin: '2099-10-2',
    estado: 'Activo',
    precioEntrada: 0,
    metrosCuadrados: 36,
    precioStand: 15000,
    idLocalidad: 1,
    idUsuario: 5,
  } as Evento;

  // 2 x 2: una entrada y tres stands
  const mapaGuardado: Mapa = {
    filas: 2,
    columnas: 2,
    aEscala: true,
    celdas: [
      { fila: 1, columna: 1, tipo: 'STAND', idStand: 1, numeroStand: 1, estadoStand: true },
      { fila: 1, columna: 2, tipo: 'ENTRADA', nombreEspacio: 'Entrada' },
      { fila: 2, columna: 1, tipo: 'STAND', idStand: 2, numeroStand: 2, estadoStand: true },
      { fila: 2, columna: 2, tipo: 'STAND', idStand: 3, numeroStand: 3, estadoStand: true },
    ],
  };

  const formValido = { invalid: false } as NgForm;

  function crear(opciones: { id?: string; ocupados?: number } = {}) {
    const enviados: { creada?: EventoRequest; cambios?: EventoUpdate } = {};
    TestBed.configureTestingModule({
      imports: [FeriaForm],
      providers: [
        provideRouter([{ path: '**', children: [] }]), // al crear navega a Gestión de stands
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(opciones.id ? { id: opciones.id } : {}) } },
        },
        { provide: AuthService, useValue: { usuarioActual: signal({ idUsuario: 5 }) } },
        { provide: LocalidadService, useValue: { listar: () => of([]) } },
        { provide: StandService, useValue: { contarOcupados: () => of(opciones.ocupados ?? 0) } },
        {
          provide: EventoService,
          useValue: {
            obtener: () => of(feria),
            obtenerMapa: () => of(mapaGuardado),
            crear: (cuerpo: EventoRequest) => {
              enviados.creada = cuerpo;
              return of({ ...feria, id: 8 });
            },
            actualizar: (_id: number, cambios: EventoUpdate) => {
              enviados.cambios = cambios;
              return of(feria);
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FeriaForm);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const celda = (fila: number, columna: number) =>
      el.querySelector<HTMLButtonElement>(`[aria-label^="Fila ${fila}, columna ${columna}:"]`)!;
    return { fixture, form: fixture.componentInstance, el, enviados, celda };
  }

  it('al crear manda el precio del stand y el mapa de la propuesta automática', () => {
    const { form, enviados } = crear();
    form.datos = {
      nombre: ' Feria nueva ',
      fechaInicio: '2099-11-1',
      fechaFin: '2099-11-2',
      precioEntrada: null,
      precioStand: 12000,
      cupoPorRubro: 3,
      idLocalidad: 1,
    };
    form.guardar(formValido);

    expect(enviados.creada?.nombre).toBe('Feria nueva');
    expect(enviados.creada?.precioStand).toBe(12000);
    expect(enviados.creada?.cupoPorRubro).toBe(3);
    expect(enviados.creada?.mapa.filas).toBe(4);
    expect(enviados.creada?.mapa.columnas).toBe(6);
    expect(enviados.creada?.mapa.celdas.length).toBe(6); // la fila de pasillo
  });

  it('al editar carga el mapa guardado en el editor', () => {
    const { celda } = crear({ id: '7' });
    expect(celda(1, 2).textContent?.trim()).toBe('Ent');
    expect(celda(2, 2).textContent?.trim()).toBe('3');
  });

  it('si no se tocó el mapa, el PUT no lo manda', () => {
    const { form, enviados } = crear({ id: '7' });
    form.datos.nombre = 'Feria de verano';
    form.guardar(formValido);
    expect(enviados.cambios).toEqual({ nombre: 'Feria de verano' });
  });

  it('si se cambió el mapa, el PUT lo manda', () => {
    const { fixture, form, enviados, celda } = crear({ id: '7' });
    celda(1, 1).click(); // la paleta arranca en Pasillo
    fixture.detectChanges();
    form.guardar(formValido);
    expect(enviados.cambios?.mapa?.celdas).toContainEqual({ fila: 1, columna: 1, tipo: 'PASILLO' });
  });

  it('con stands reservados el mapa queda bloqueado y no se manda', () => {
    const { fixture, form, enviados, celda } = crear({ id: '7', ocupados: 2 });
    expect(celda(1, 1).disabled).toBe(true);
    form.datos.precioStand = 20000;
    form.guardar(formValido);
    fixture.detectChanges();
    expect(enviados.cambios).toEqual({ precioStand: 20000 });
  });

    it('al editar arranca con el cupo de la feria y manda el nuevo si se cambia', () => {
    const { form, enviados } = crear({ id: '7' });
    expect(form.datos.cupoPorRubro).toBe(3); // la feria de prueba no trae cupo: se usa el del backend
    form.datos.cupoPorRubro = 5;
    form.guardar(formValido);
    expect(enviados.cambios).toEqual({ cupoPorRubro: 5 });
  });


  it('no deja guardar un mapa sin stands', () => {
    const { form, enviados } = crear();
    form.datos = {
      nombre: 'Feria',
      fechaInicio: '2099-11-1',
      fechaFin: '2099-11-2',
      precioEntrada: null,
      precioStand: 1000,
      cupoPorRubro: 3,
      idLocalidad: 1,
    };
    form.cambiarMapa({ filas: 1, columnas: 1, celdas: [{ fila: 1, columna: 1, tipo: 'PASILLO' }] });
    form.guardar(formValido);
    expect(enviados.creada).toBeUndefined();
  });
});