import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { StandService } from '../../../core/services/stand.service';
import { EstadoEvento } from '../../../core/models/evento.model';
import { Stand } from '../../../core/models/stand.model';
import { leerError } from '../../../core/utils/api-error.util';
import { BadgeEstado } from '../../../shared/components/badge-estado/badge-estado';
import { ModalConfirmacion } from '../../../shared/components/modal-confirmacion/modal-confirmacion';
import { Paginador } from '../../../shared/components/paginador/paginador';
import { formatoPrecio } from '../../../shared/utils/precio';
import { estadoPagoDe, formatoCuentaRegresiva, segundosRestantes } from '../../../shared/utils/pago';

const POR_PAGINA = 10;

@Component({
  selector: 'app-mis-reservas',
  imports: [RouterLink, BadgeEstado, ModalConfirmacion, Paginador],
  templateUrl: './mis-reservas.html',
  styleUrl: './mis-reservas.css',
})
export class MisReservas {
  private readonly auth = inject(AuthService);
  private readonly standService = inject(StandService);
  private readonly route = inject(ActivatedRoute);

  readonly precio = formatoPrecio;

  readonly reservas = signal<Stand[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(0); 
  readonly totalPaginas = signal(0);
  readonly cargando = signal(true);
  readonly mensajeError = signal('');
  readonly mensajeOk = signal('');

  // Reserva que se está por cancelar: abre el modal de confirmación
  readonly standElegido = signal<Stand | null>(null);
  readonly procesando = signal(false);
  // Stand cuyo pago se está abriendo en Mercado Pago
  readonly pagandoId = signal<number | null>(null);

  // Reloj para la cuenta regresiva de las reservas pendientes de pago
  readonly ahora = signal(Date.now());
  readonly errorModal = signal<string | null>(null);

  readonly mensajeModal = computed(() => {
    const stand = this.standElegido();
    if (!stand) return '';
    if (estadoPagoDe(stand) === 'PAGADO') {
      return `Ya pagaste el stand ${stand.numeroStand} de "${stand.nombreEvento}". Se le envía un pedido de cancelación a la organizadora: ella decide y, si lo aprueba, te devuelve el dinero desde Mercado Pago.`;
    }
    return `Vas a liberar el stand ${stand.numeroStand} de "${stand.nombreEvento}". Otra persona podría reservarlo.`;
  });

  constructor() {
    const reloj = setInterval(() => this.ahora.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));

    // Al volver de Mercado Pago la URL trae ?pago=ok|error|pendiente&payment_id=...
    const consulta = this.route.snapshot.queryParamMap;
    const resultado = consulta.get('pago');
    const idPago = consulta.get('payment_id');
        if (resultado && idPago && resultado !== 'error') {
      this.verificarPago(idPago);
    } else {
      this.cargar(0);
      this.avisarResultado(resultado);
    }
  }

  // GET /api/pagos/verificar?payment_id=: confirma el pago aunque el webhook no haya llegado
   private verificarPago(idPago: string): void {
    this.standService.verificarPago(idPago).subscribe({
      next: (res) => {
        this.cargar(0);
        if (res.estadoMp === 'approved') {
          this.mensajeOk.set(`¡Pago aprobado! El stand ${res.stand.numeroStand} es tuyo.`);
        } else {
          this.avisarResultado('pendiente');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.cargar(0);
        this.mensajeError.set(leerError(err).mensaje);
      },
    });
  }

  private avisarResultado(resultado: string | null): void {
    if (resultado === 'error') {
      this.mensajeError.set(
        'El pago no se pudo completar. Tu stand sigue reservado hasta que venza el plazo: podés intentarlo de nuevo con "Pagar ahora".',
      );
    } else if (resultado === 'pendiente') {
      this.mensajeOk.set(
        'Tu pago está pendiente de acreditación. Cuando Mercado Pago lo confirme, el stand queda pagado.',
      );
    }
  }

  // GET /api/stands?idUsuario={yo}&page=&size=10
  cargar(pagina: number): void {
    const usuario = this.auth.usuarioActual();
    if (!usuario) {
      this.cargando.set(false);
      this.mensajeError.set('Iniciá sesión para ver tus reservas.');
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set('');
    this.standService
      .listar({ idUsuario: usuario.idUsuario }, { page: pagina, size: POR_PAGINA })
      .subscribe({
        next: (resultado) => {
          // Si se canceló la última reserva de la página, se vuelve a la anterior
          if (resultado.content.length === 0 && pagina > 0) {
            this.cargar(pagina - 1);
            return;
          }
          this.reservas.set(resultado.content);
          this.total.set(resultado.totalElements);
          this.pagina.set(resultado.number);
          this.totalPaginas.set(resultado.totalPages);
          this.cargando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.cargando.set(false);
          this.mensajeError.set(leerError(err).mensaje);
        },
      });
  }

  // El texto del stand viene como string del backend: acá se acota al tipo del badge
  estadoFeria(stand: Stand): EstadoEvento {
    return stand.estadoEvento as EstadoEvento;
  }

  estadoPago(stand: Stand) {
    return estadoPagoDe(stand);
  }

  // Segundos que le quedan a una reserva pendiente para pagarse
  restante(stand: Stand): number {
    return segundosRestantes(stand.reservadoHasta, this.ahora());
  }

  cuenta(stand: Stand): string {
    return formatoCuentaRegresiva(this.restante(stand));
  }

  puedePagar(stand: Stand): boolean {
    return (
      estadoPagoDe(stand) === 'PENDIENTE' &&
      stand.estadoEvento !== 'Cancelado' &&
      this.restante(stand) > 0
    );
  }

  // En una feria cancelada no se muestran acciones. Con la cancelación ya pedida, tampoco
  puedeCancelar(stand: Stand): boolean {
    return stand.estadoEvento !== 'Cancelado' && estadoPagoDe(stand) !== 'CANCELACION_SOLICITADA';
  }

  // POST /api/pagos/stand/{id}/preferencia y redirección a Mercado Pago
  pagar(stand: Stand): void {
    if (!this.puedePagar(stand)) return;
    this.mensajeOk.set('');
    this.mensajeError.set('');
    this.pagandoId.set(stand.idStand);
    this.standService.crearPreferencia(stand.idStand).subscribe({
      next: (preferencia) => this.redirigir(preferencia.initPoint),
      error: (err: HttpErrorResponse) => {
        this.pagandoId.set(null);
        this.mensajeError.set(leerError(err).mensaje);
      },
    });
  }

  // Aparte para poder reemplazarlo en los tests
  protected redirigir(url: string): void {
    window.location.assign(url);
  }

  pedirCancelar(stand: Stand): void {
    if (!this.puedeCancelar(stand)) return;
    this.mensajeOk.set('');
    this.errorModal.set(null);
    this.standElegido.set(stand);
  }

  cerrarModal(): void {
    if (this.procesando()) return;
    this.standElegido.set(null);
    this.errorModal.set(null);
  }

  // PUT /api/stands/{id}/cancelar-reserva
  confirmarCancelacion(): void {
    const stand = this.standElegido();
    if (!stand) return;

    this.procesando.set(true);
    this.errorModal.set(null);
    this.standService.cancelarReserva(stand.idStand).subscribe({
      next: (resultado) => {
        this.procesando.set(false);
        this.standElegido.set(null);
        this.mensajeOk.set(
          estadoPagoDe(resultado) === 'CANCELACION_SOLICITADA'
            ? `Enviamos tu pedido de cancelación del stand ${stand.numeroStand}. La organizadora lo va a revisar y, si lo aprueba, te devuelve el dinero desde Mercado Pago.`
            : `Se canceló tu reserva del stand ${stand.numeroStand}.`,
        );
        this.cargar(this.pagina());
      },
      error: (err: HttpErrorResponse) => {
        this.procesando.set(false);
        this.errorModal.set(leerError(err).mensaje);
      },
    });
  }
}