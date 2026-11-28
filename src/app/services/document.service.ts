import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Documentos PDF que emite el sistema: comprobante al ingresar y certificado al resolver. */
export type DocumentType = 'INGRESO' | 'RESOLUCION';

/** Resultado de verificar el código de un documento (solo Operador y Admin). */
export interface DocumentVerification {
  valid: boolean;
  requestId?: number;
  documentType?: string;
  procedureType?: string;
  currentStatus?: string;
  requesterName?: string;
  createdAt?: string;
}

/** Descarga de PDF y verificación de su código, vía BFF / API Gateway. */
@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly baseUrl = `${environment.apiBffUrl}/api/requests`;

  constructor(private http: HttpClient) {}

  /** Pide el PDF de una solicitud. El backend decide si el usuario puede verlo (el Cliente, solo los suyos). */
  download(requestId: number, type: DocumentType): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${requestId}/document`, {
      params: new HttpParams().set('type', type),
      responseType: 'blob'
    });
  }

  verify(code: string): Observable<DocumentVerification> {
    return this.http.get<DocumentVerification>(`${this.baseUrl}/documents/verify`, {
      params: new HttpParams().set('code', code.trim())
    });
  }
}
