import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription, catchError, exhaustMap, forkJoin, map, of, tap, timer } from 'rxjs';
import { Kpis, ProcedureMetric, ReportService } from '../../services/report.service';
import { LIVE_REFRESH_MS } from '../../utils/live-refresh';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reports.html',
  styleUrl: './reports.scss'
})
export class Reports implements OnInit, OnDestroy {
  kpis: Kpis = { totalRequests: 0, totalSuccess: 0, totalFailed: 0 };
  procedures: ProcedureMetric[] = [];
  isLoading = true;
  paused = false;
  lastUpdate: Date | null = null;
  pageError = '';

  private polling?: Subscription;

  constructor(private reportService: ReportService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.startPolling();
  }

  ngOnDestroy(): void {
    this.polling?.unsubscribe();
  }

  /** Trámites ingresados que aún no se resuelven ni se rechazan. */
  get inProgress(): number {
    return Math.max(0, this.kpis.totalRequests - this.kpis.totalSuccess - this.kpis.totalFailed);
  }

  /** Porcentaje de trámites ingresados que terminaron resueltos. */
  get resolutionRate(): number {
    return this.percent(this.kpis.totalSuccess, this.kpis.totalRequests);
  }

  percent(part: number, total: number): number {
    return total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0;
  }

  togglePause(): void {
    this.paused = !this.paused;
    if (this.paused) {
      this.polling?.unsubscribe();
    } else {
      this.startPolling();
    }
  }

  refreshNow(): void {
    this.fetch().subscribe();
  }

  trackByName(_: number, p: ProcedureMetric): string {
    return p.actionName;
  }

  /**
   * Refresca de inmediato y luego cada LIVE_REFRESH_MS; al pausar o salir de la vista se cancela.
   * `exhaustMap` ignora un tick si la consulta anterior sigue en curso, así un backend lento
   * nunca acumula peticiones.
   */
  private startPolling(): void {
    this.polling?.unsubscribe();
    this.polling = timer(0, LIVE_REFRESH_MS).pipe(exhaustMap(() => this.fetch())).subscribe();
  }

  /** Consulta KPIs y métricas; los errores se muestran en pantalla y no detienen el polling. */
  private fetch(): Observable<void> {
    return forkJoin({ kpis: this.reportService.getKpis(), procedures: this.reportService.getProcedures() }).pipe(
      tap(({ kpis, procedures }) => {
        this.kpis = kpis;
        this.procedures = procedures;
        this.lastUpdate = new Date();
        this.pageError = '';
        this.isLoading = false;
        this.cdr.detectChanges();
      }),
      map(() => undefined),
      catchError((err: HttpErrorResponse) => {
        this.isLoading = false;
        this.pageError = this.describeError(err);
        this.cdr.detectChanges();
        return of(undefined);
      })
    );
  }

  private describeError(err: HttpErrorResponse): string {
    if (err.status === 403) return 'No tienes permiso para ver los reportes (se requiere rol Admin).';
    if (err.status === 502 || err.status === 504) return 'El servicio de reportes no responde. Reintentando en el próximo ciclo.';
    return 'No se pudieron cargar las métricas.';
  }
}
