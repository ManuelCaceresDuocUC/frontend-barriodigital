import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Totales globales calculados por ms-barriodigital-report a partir de los eventos de Kafka. */
export interface Kpis {
  totalRequests: number;
  totalSuccess: number;
  totalFailed: number;
}

/** Métricas de un tipo de trámite: ingresados, resueltos y rechazados. */
export interface ProcedureMetric {
  actionName: string;
  totalRequests: number;
  successCount: number;
  failedCount: number;
}

/** Solicitudes ingresadas en la hora que empieza en {@code hour} (ISO). */
export interface HourlyPoint {
  hour: string;
  count: number;
}

export interface ProcedureResolution {
  procedure: string;
  resolvedCount: number;
  averageMinutes: number;
}

/** {@code averageMinutes} es null mientras no haya solicitudes resueltas. */
export interface ResolutionTime {
  resolvedCount: number;
  averageMinutes: number | null;
  byProcedure: ProcedureResolution[];
}

export interface ActiveStatus {
  status: string;
  count: number;
}

/** Reportería en tiempo real (Admin) vía BFF / API Gateway. */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly baseUrl = `${environment.apiBffUrl}/api/report`;

  constructor(private http: HttpClient) {}

  getKpis(): Observable<Kpis> {
    return this.http.get<Kpis>(`${this.baseUrl}/kpis`);
  }

  getProcedures(): Observable<ProcedureMetric[]> {
    return this.http.get<ProcedureMetric[]>(`${this.baseUrl}/top-procedures`);
  }

  getHourly(hours = 24): Observable<HourlyPoint[]> {
    return this.http.get<HourlyPoint[]>(`${this.baseUrl}/hourly`, { params: { hours } });
  }

  getResolutionTime(): Observable<ResolutionTime> {
    return this.http.get<ResolutionTime>(`${this.baseUrl}/resolution-time`);
  }

  getActiveStatuses(): Observable<ActiveStatus[]> {
    return this.http.get<ActiveStatus[]>(`${this.baseUrl}/active-statuses`);
  }
}
