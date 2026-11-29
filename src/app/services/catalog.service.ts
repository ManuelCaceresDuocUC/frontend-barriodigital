import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type FieldType = 'TEXT' | 'TEXTAREA' | 'NUMBER' | 'DATE' | 'SELECT' | 'CHECKBOX';

/** Un campo del formulario de un trámite, tal como lo entrega el catálogo. */
export interface ProcedureField {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  help: string | null;
  options: string[];
}

/** Un campo al enviarlo al catálogo: las opciones de una lista van separadas por «|». */
export interface ProcedureFieldRequest {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  help: string | null;
  options: string | null;
}

export interface ProcedureType {
  id: number;
  name: string;
  requirements: string;
  dailyQuota: number;
  active: boolean;
  category: string;
  fields: ProcedureField[];
  /** Clave del icono (ver utils/procedure-icons); nulo si no tiene uno. */
  icon: string | null;
}

/** Datos que se envían al crear o editar un tipo de trámite. */
export interface ProcedureRequest {
  name: string;
  requirements: string;
  dailyQuota: number;
  category: string;
  fields: ProcedureFieldRequest[];
  icon: string | null;
}

/** Cupo de un tipo de trámite para el día de hoy. */
export interface QuotaStatus {
  procedureId: number;
  name: string;
  date: string;
  dailyQuota: number;
  used: number;
  available: number;
}

/** Acceso a los tipos de trámite de ms-barriodigital-catalog (vía BFF / API Gateway). */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly baseUrl = `${environment.apiBffUrl}/api/catalog/procedures`;

  constructor(private http: HttpClient) {}

  /** Cliente recibe solo los tipos activos; Operador y Admin reciben todos. */
  list(): Observable<ProcedureType[]> {
    return this.http.get<ProcedureType[]>(this.baseUrl);
  }

  /** Solo Admin. */
  create(request: ProcedureRequest): Observable<ProcedureType> {
    return this.http.post<ProcedureType>(this.baseUrl, request);
  }

  /** Solo Admin. */
  update(id: number, request: ProcedureRequest): Observable<ProcedureType> {
    return this.http.put<ProcedureType>(`${this.baseUrl}/${id}`, request);
  }

  /** Solo Admin. Baja lógica: el tipo deja de ofrecerse, pero no se borra. */
  deactivate(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /** Solo Admin. Vuelve a ofrecer un tipo desactivado. Idempotente. */
  activate(id: number): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}/activate`, null);
  }

  /** Admin y Operador: ajustan el cupo diario sin tocar el resto del trámite. */
  updateQuota(id: number, dailyQuota: number): Observable<ProcedureType> {
    return this.http.put<ProcedureType>(`${this.baseUrl}/${id}/quota`, { dailyQuota });
  }

  /** Admin y Operador. */
  quota(id: number): Observable<QuotaStatus> {
    return this.http.get<QuotaStatus>(`${this.baseUrl}/${id}/quota`);
  }
}
