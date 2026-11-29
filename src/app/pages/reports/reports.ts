import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription, catchError, exhaustMap, forkJoin, map, of, tap, timer } from 'rxjs';
import { ActiveStatus, HourlyPoint, Kpis, ProcedureMetric, ReportService, ResolutionTime } from '../../services/report.service';
import { formatDuration } from '../../utils/duration';
import { statusLabel } from '../../utils/request-status';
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
  hourly: HourlyPoint[] = [];
  resolution: ResolutionTime = { resolvedCount: 0, averageMinutes: null, byProcedure: [] };
  activeStatuses: ActiveStatus[] = [];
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

  /** Ingresos de la hora con más movimiento; sirve de escala para las barras (mínimo 1). */
  get hourlyMax(): number {
    return Math.max(1, ...this.hourly.map(h => h.count));
  }

  get hourlyTotal(): number {
    return this.hourly.reduce((sum, h) => sum + h.count, 0);
  }

  /** Solo se rotulan algunas horas, para que las etiquetas no se amontonen. */
  showHourLabel(index: number): boolean {
    return index % 3 === 0 || index === this.hourly.length - 1;
  }

  get activeTotal(): number {
    return this.activeStatuses.reduce((sum, s) => sum + s.count, 0);
  }

  statusLabel(status: string): string {
    return statusLabel(status);
  }

  duration(minutes: number | null): string {
    return formatDuration(minutes);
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

  trackByHour(_: number, h: HourlyPoint): string {
    return h.hour;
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
    return forkJoin({
      kpis: this.reportService.getKpis(),
      procedures: this.reportService.getProcedures(),
      hourly: this.reportService.getHourly(24),
      resolution: this.reportService.getResolutionTime(),
      activeStatuses: this.reportService.getActiveStatuses()
    }).pipe(
      tap(({ kpis, procedures, hourly, resolution, activeStatuses }) => {
        this.kpis = kpis;
        this.procedures = procedures;
        this.hourly = hourly;
        this.resolution = resolution;
        this.activeStatuses = activeStatuses;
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
