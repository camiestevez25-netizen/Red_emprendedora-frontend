import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EventoService } from './evento.service';
import { Mapa } from '../models/mapa.model';
import { environment } from '../../../environments/environment';

describe('EventoService', () => {
  let service: EventoService;
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/eventos`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EventoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('obtenerMapa pide el mapa de la feria y devuelve sus celdas', () => {
    const mapa: Mapa = {
      filas: 1,
      columnas: 2,
      aEscala: true,
      celdas: [
        { fila: 1, columna: 1, tipo: 'STAND', idStand: 10, numeroStand: 1, estadoStand: true },
        { fila: 1, columna: 2, tipo: 'BANOS', nombreEspacio: 'Baños' },
      ],
    };
    let recibido: Mapa | undefined;

    service.obtenerMapa(5).subscribe((m) => (recibido = m));

    const req = http.expectOne(`${url}/5/mapa`);
    expect(req.request.method).toBe('GET');
    req.flush(mapa);
    expect(recibido).toEqual(mapa);
  });
});