import { Component, computed, input, output } from '@angular/core';

// Paginador reutilizable. Las páginas empiezan en 0, como en Spring.
// Si hay una sola página (o ninguna) no se muestra.
// Uso:
// <app-paginador [pagina]="pagina()" [totalPaginas]="totalPaginas()" (cambioPagina)="irAPagina($event)" />
@Component({
  selector: 'app-paginador',
  imports: [],
  templateUrl: './paginador.html',
  styleUrl: './paginador.css',
})
export class Paginador {
  readonly pagina = input.required<number>();
  readonly totalPaginas = input.required<number>();

  readonly cambioPagina = output<number>();

  // Botones a dibujar. Con pocas páginas se muestran todas: [0, 1, 2, 3].
  // Con muchas, solo la primera, la última y las vecinas de la actual,
  // y un -1 donde van los "…": por ejemplo [0, -1, 9, 10, 11, -1, 42].
  readonly paginas = computed(() => {
    const total = this.totalPaginas();
    const actual = this.pagina();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);

    const lista: number[] = [0];
    const desde = Math.max(1, actual - 1);
    const hasta = Math.min(total - 2, actual + 1);
    if (desde > 1) lista.push(-1);
    for (let n = desde; n <= hasta; n++) lista.push(n);
    if (hasta < total - 2) lista.push(-1);
    lista.push(total - 1);
    return lista;
  });
  
  ir(n: number): void {
    if (n >= 0 && n < this.totalPaginas() && n !== this.pagina()) {
      this.cambioPagina.emit(n);
    }
  }
}