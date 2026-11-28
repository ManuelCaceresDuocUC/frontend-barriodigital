import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, catchError, exhaustMap, map, of, tap, timer } from 'rxjs';
import { Pagination } from '../../shared/pagination/pagination';
import { AUDIT_TOPICS, AuditEvent, AuditPage, AuditService } from '../../services/audit.service';
import { AuditSummary, prettyJson, summarizeEvent, topicLabel } from '../../utils/audit-event';
import { LIVE_REFRESH_MS } from '../../utils/live-refresh';

@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination],
  templateUrl: './audit.html',
  styleUrl: './audit.scss'
})
export class Audit implements OnInit, OnDestroy {
  readonly topics = AUDIT_TOPICS;

  events: AuditEvent[] = [];
  total = 0;
  topic = '';
  page = 1;
  pageSize = 10;
  isLoading = true;
  paused = false;
  lastUpdate: Date | null = null;
  pageError = '';
  expandedId: number | null = null;
  /** Eventos que llegaron en la última consulta (se resaltan un instante); vacío en la primera carga. */
  freshIds = new Set<number>();

  private polling?: Subscription;
  /** Identifica la última consulta lanzada: una respuesta anterior (p. ej. de otra página) se descarta. */
  private requestSeq = 0;

  constructor(private auditService: AuditService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.startPolling();
  }

  ngOnDestroy(): void {
    this.polling?.unsubscribe();
  }

  onTopicChange(): void {
    this.page = 1;
    this.load();
  }

  onPageChange(page: number): void {
    this.page = page;
    this.load();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.page = 1;
    this.load();
  }

  togglePause(): void {
    this.paused = !this.paused;
    if (this.paused) {
      this.polling?.unsubscribe();
    } else {
      this.startPolling();
    }
  }

  toggle(event: AuditEvent): void {
    this.expandedId = this.expandedId === event.id ? null : event.id;
  }

  topicLabel(topic: string): string {
    return topicLabel(topic);
  }

  summary(event: AuditEvent): AuditSummary {
    return summarizeEvent(event.topicName, event.payload);
  }

  pretty(event: AuditEvent): string {
    return prettyJson(event.payload);
  }

  trackById(_: number, event: AuditEvent): number {
    return event.id;
  }

  /** Carga explícita (filtro, paginación o botón): muestra el indicador y cierra la fila abierta. */
  load(): void {
    this.isLoading = true;
    this.expandedId = null;
    this.freshIds = new Set<number>();
    this.fetch().subscribe();
  }

  /**
   * Refresca de inmediato y luego cada LIVE_REFRESH_MS. `exhaustMap` ignora un tick si la consulta
   * anterior sigue en curso, así un backend lento nunca acumula peticiones.
   */
  private startPolling(): void {
    this.polling?.unsubscribe();
    this.polling = timer(0, LIVE_REFRESH_MS).pipe(exhaustMap(() => this.fetch())).subscribe();
  }

  /** Consulta la página actual; los errores se muestran en pantalla y no detienen el polling. */
  private fetch(): Observable<void> {
    const seq = ++this.requestSeq;
    return this.auditService.list(this.topic, this.page, this.pageSize).pipe(
      tap(result => {
        if (seq === this.requestSeq) {
          this.apply(result);
        }
      }),
      map(() => undefined),
      catchError((err: HttpErrorResponse) => {
        if (seq === this.requestSeq) {
          this.isLoading = false;
          this.pageError = this.describeError(err);
          this.cdr.detectChanges();
        }
        return of(undefined);
      })
    );
  }

  private apply(result: AuditPage): void {
    const hadData = this.lastUpdate !== null && !this.isLoading;
    const previous = new Set(this.events.map(e => e.id));
    this.freshIds = hadData
      ? new Set(result.events.filter(e => !previous.has(e.id)).map(e => e.id))
      : new Set<number>();
    this.events = result.events;
    this.total = result.total;
    this.lastUpdate = new Date();
    this.pageError = '';
    this.isLoading = false;
    this.cdr.detectChanges();
  }

  private describeError(err: HttpErrorResponse): string {
    if (err.status === 403) return 'No tienes permiso para ver la auditoría (se requiere rol Auditor o Admin).';
    if (err.status === 502 || err.status === 504) return 'El servicio de auditoría no responde. Reintentando en el próximo ciclo.';
    return 'No se pudo cargar la auditoría.';
  }
}
