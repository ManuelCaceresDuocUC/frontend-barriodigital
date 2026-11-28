import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { displayDate, statusLabel } from '../../utils/request-status';

/** Lo que el resumen necesita de cada solicitud. */
interface RequestSummary {
  id: number;
  type: string | null;
  status: string;
  createdAt: string;
}

interface Stat {
  label: string;
  value: number;
  /** Color de la cifra: verde para lo resuelto, rojo para lo rechazado. */
  tone?: 'ok' | 'bad';
}

/** Cuántas solicitudes recientes se listan. */
const RECENT_COUNT = 5;

/**
 * Pantalla de inicio. Resume las solicitudes que el usuario puede ver (el backend decide cuáles: el vecino
 * solo las suyas, el personal todas), así que no hay datos escritos a mano.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class Dashboard implements OnInit {
  stats: Stat[] = [];
  recent: RequestSummary[] = [];
  total = 0;
  isLoading = true;
  loadError = false;

  private readonly apiUrl = `${environment.apiBffUrl}/api/requests`;

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  /** El vecino ve el resumen de lo suyo; Operador, Admin y Auditor ven el de toda la comuna. */
  get isCitizenOnly(): boolean {
    return this.authService.hasRole('Cliente') && !this.authService.hasAnyRole(['Operador', 'Admin', 'Auditor']);
  }

  get firstName(): string {
    return this.authService.getUserName().trim().split(' ')[0];
  }

  get canCreate(): boolean {
    return this.authService.hasAnyRole(['Cliente', 'Operador', 'Admin']);
  }

  statusLabel(status: string | null | undefined): string {
    return statusLabel(status);
  }

  displayDate(value: string | null | undefined): string {
    return displayDate(value);
  }

  trackById(_: number, item: RequestSummary): number {
    return item.id;
  }

  load(): void {
    this.isLoading = true;
    this.loadError = false;
    this.http.get<RequestSummary[]>(this.apiUrl)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => this.summarize(Array.isArray(data) ? data : []),
        error: (err) => {
          console.error('Error al cargar el resumen:', err);
          this.loadError = true;
        }
      });
  }

  private summarize(requests: RequestSummary[]): void {
    const count = (...statuses: string[]): number => requests.filter(r => statuses.includes(r.status)).length;

    this.total = requests.length;
    this.stats = this.isCitizenOnly
      ? [
          { label: 'En trámite', value: count('INGRESADO', 'ADMITIDO', 'EN_GESTION', 'EN_TERRENO') },
          { label: 'Resueltas', value: count('RESUELTO'), tone: 'ok' },
          { label: 'Rechazadas', value: count('RECHAZADO'), tone: 'bad' }
        ]
      : [
          { label: 'Por admitir', value: count('INGRESADO') },
          { label: 'En gestión', value: count('ADMITIDO', 'EN_GESTION') },
          { label: 'En terreno', value: count('EN_TERRENO') },
          { label: 'Resueltas', value: count('RESUELTO'), tone: 'ok' }
        ];
    // Los ids crecen con cada ingreso, así que el mayor es el más reciente.
    this.recent = [...requests].sort((a, b) => b.id - a.id).slice(0, RECENT_COUNT);
  }
}
