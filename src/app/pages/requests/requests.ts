import { Component, OnInit, ChangeDetectorRef, HostListener, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { CatalogService, ProcedureField, ProcedureType } from '../../services/catalog.service';
import { AnswerValues, buildAnswers, missingRequired } from '../../utils/form-answers';
import { DocumentService, DocumentType, DocumentVerification } from '../../services/document.service';
import { documentFileName, saveBlob } from '../../utils/download';
import { environment } from '../../../environments/environment';
import { normalizeRut, rutValidator } from '../../utils/rut';
import { displayDate, statusLabel } from '../../utils/request-status';
import { normalizeText } from '../../utils/text';
import { Pagination } from '../../shared/pagination/pagination';
import { ProcedureIcon } from '../../shared/procedure-icon/procedure-icon';

export interface RequestModel {
  id?: number;
  type: string | null;
  description: string | null;
  /** Lo que el vecino respondió en el formulario del trámite (vacío en trámites sin formulario). */
  answers?: { key: string; label: string; value: string }[];
  status: string;
  createdAt: string;
  userId?: string | null;
  userEmail?: string | null;
}

/** Un cambio de estado de una solicitud, tal como lo devuelve GET /api/requests/{id}/history. */
export interface StatusChange {
  fromStatus: string | null;
  toStatus: string;
  changedAt: string;
  /** Solo el personal recibe nombre y correo; el vecino recibe únicamente el rol. */
  changedByName: string | null;
  changedByEmail: string | null;
  changedByRole: string | null;
  reason: string | null;
  /** Cuadrilla asignada (solo en el cambio a EN_TERRENO y solo visible para el personal). */
  crewName?: string | null;
  crewMembers?: string | null;
  crewVehiclePlate?: string | null;
  crewVehicleType?: string | null;
  crewPhone?: string | null;
}

/** Datos de la cuadrilla que se envían al pasar a EN_TERRENO. */
export interface CrewForm {
  name: string;
  members: string;
  vehiclePlate: string;
  vehicleType: string;
  contactPhone: string;
  /** Correo donde llega la orden de visita. */
  email: string;
}

@Component({
  selector: 'app-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, Pagination, ProcedureIcon],
  templateUrl: './requests.html',
  styleUrls: ['./requests.scss']
})
export class Requests implements OnInit {
  /** Estados posibles de una solicitud (valores del enum del backend). */
  readonly statusOptions = ['INGRESADO', 'ADMITIDO', 'EN_GESTION', 'EN_TERRENO', 'RESUELTO', 'RECHAZADO'];
  readonly pageSizeOptions = [5, 10, 20, 50];
  /** Largo máximo del motivo de rechazo (el backend rechaza más de 500 con 400). */
  readonly reasonMaxLength = 500;

  requestsList: RequestModel[] = [];

  // Búsqueda, filtros y paginación (todo en el cliente: el backend entrega la lista completa)
  searchTerm = '';
  statusFilter = '';
  typeFilter = '';
  requesterFilter = '';
  dateFrom = '';
  dateTo = '';
  page = 1;
  pageSize = 10;
  filteredRequests: RequestModel[] = [];
  pagedRequests: RequestModel[] = [];
  typeOptions: string[] = [];
  requesterOptions: string[] = [];

  isLoading = false;
  showModal = false;
  /** El trámite se eligió en «Trámites»: el modal lo muestra fijo en vez de ofrecer la lista. */
  lockedProcedure = false;
  requestForm!: FormGroup;

  // Tipos de trámite (catálogo)
  procedures: ProcedureType[] = [];
  proceduresLoading = false;
  proceduresError: string | null = null;

  // Estado de las peticiones en curso y errores visibles
  isSaving = false;
  isUpdating = false;

  // Rechazo: la ventana pide el motivo antes de enviar el cambio de estado
  rejectTarget: RequestModel | null = null;
  rejectReason = '';
  rejectError: string | null = null;

  // Cancelación en terreno: la solicitud vuelve a EN_GESTION con el motivo que informó la cuadrilla
  cancelTarget: RequestModel | null = null;
  cancelReason = '';
  cancelError: string | null = null;

  // Asignación de cuadrilla al pasar a EN_TERRENO
  crewTarget: RequestModel | null = null;
  crew: CrewForm = this.emptyCrew();
  crewError: string | null = null;

  // Formulario propio del trámite elegido (respuestas por clave de campo)
  answerValues: AnswerValues = {};
  answersTouched = false;

  // Historial de cambios de estado de una solicitud
  historyTarget: RequestModel | null = null;
  historyItems: StatusChange[] = [];
  historyLoading = false;
  historyError: string | null = null;
  formError: string | null = null;
  pageError: string | null = null;
  /** Aviso de éxito (por ejemplo, que el comprobante se descargó y se envió por correo). */
  pageNotice: string | null = null;

  /** Menú "Más acciones" abierto: la solicitud y dónde dibujarlo (posición fija, para que la tabla no lo recorte). */
  menuItem: RequestModel | null = null;
  menuPos: { top?: number; bottom?: number; right: number } = { right: 0 };

  // Verificación del código de un documento PDF (solo Operador y Admin)
  showVerify = false;
  verifyCode = '';
  verifying = false;
  verifyResult: DocumentVerification | null = null;
  verifyError: string | null = null;

  private apiUrl = `${environment.apiBffUrl}/api/requests`;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private catalogService: CatalogService,
    private documentService: DocumentService,
    public authService: AuthService,
    private router: Router,
    @Optional() private route: ActivatedRoute | null
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.fetchRequests();
    this.openFromTramites();
  }

  /**
   * El vecino llega desde «Trámites» con `?nuevo=<id>`: se abre el formulario de ese trámite.
   * El parámetro se quita de la URL para que recargar la página no vuelva a abrirlo.
   */
  private openFromTramites(): void {
    const raw = this.route?.snapshot.queryParamMap.get('nuevo');
    if (raw === null || raw === undefined) return;
    const id = Number(raw);
    this.router.navigate([], { queryParams: { nuevo: null }, queryParamsHandling: 'merge', replaceUrl: true });
    if (Number.isInteger(id) && id > 0) {
      this.openModal(id);
    }
  }

  /** El vecino ingresa solicitudes desde «Trámites»; el personal, desde el formulario de esta pantalla. */
  onNewRequest(): void {
    if (this.isCitizenOnly) {
      this.router.navigate(['/tramites']);
    } else {
      this.openModal();
    }
  }

  initForm(): void {
    this.requestForm = this.fb.group({
      procedureId: [null, Validators.required],
      // Solo se usa en trámites sin formulario propio.
      description: ['', [Validators.maxLength(255)]],
      citizenRut: ['', [rutValidator]],
      // Solo el personal lo completa; un Cliente usa el correo de su cuenta (lo toma el backend del JWT).
      citizenEmail: ['', this.isStaff ? [Validators.required, Validators.email, Validators.maxLength(254)] : []]
    });
  }

  /** Operador y Admin ingresan la solicitud a nombre de un vecino, así que deben indicar su correo. */
  get isStaff(): boolean {
    return this.authService.hasAnyRole(['Operador', 'Admin']);
  }

  /** La columna y el filtro de solicitante solo existen para el personal. */
  get canSeeRequester(): boolean {
    return this.authService.hasAnyRole(['Operador', 'Admin', 'Auditor']);
  }

  /** Columnas visibles de la tabla (para el colspan de las filas vacías). */
  get columnCount(): number {
    return 5 + (this.canSeeRequester ? 1 : 0);
  }

  /** El Cliente solo ve sus solicitudes: el texto de la pantalla se lo dice así. */
  get isCitizenOnly(): boolean {
    return this.authService.hasRole('Cliente') && !this.authService.hasAnyRole(['Operador', 'Admin']);
  }

  get hasActiveFilters(): boolean {
    return !!(this.searchTerm.trim() || this.statusFilter || this.typeFilter
      || this.requesterFilter || this.dateFrom || this.dateTo);
  }

  /** "Desde" posterior a "Hasta": ninguna solicitud puede cumplirlo. */
  get dateRangeInvalid(): boolean {
    return !!this.dateFrom && !!this.dateTo && this.dateFrom > this.dateTo;
  }

  /** Tipo de trámite elegido en el formulario (para mostrar sus requisitos). */
  get selectedProcedure(): ProcedureType | null {
    const id = this.requestForm?.value?.procedureId;
    return this.procedures.find(p => p.id === id) ?? null;
  }

  /** Campos del formulario del trámite elegido; vacío si el trámite no tiene (se pide una descripción). */
  get formFields(): ProcedureField[] {
    return this.selectedProcedure?.fields ?? [];
  }

  /** El formulario cambia con el trámite: se parte de cero para no arrastrar respuestas de otro. */
  onProcedureChange(): void {
    this.answerValues = {};
    this.answersTouched = false;
    this.formError = null;
  }

  /** Lo que falta responder en el formulario del trámite (o la descripción, en trámites sin formulario). */
  get answersMissing(): string[] {
    if (!this.selectedProcedure) return [];
    if (this.formFields.length === 0) {
      return (this.requestForm.value.description ?? '').trim().length >= 5 ? [] : ['Descripción'];
    }
    return missingRequired(this.formFields, this.answerValues);
  }

  /** Con `procedureId` el trámite viene elegido (desde «Trámites») y no se puede cambiar en el modal. */
  openModal(procedureId?: number): void {
    this.formError = null;
    this.pageNotice = null;
    this.answerValues = {};
    this.answersTouched = false;
    this.requestForm.reset({ procedureId: null, description: '', citizenRut: '', citizenEmail: '' });
    this.lockedProcedure = procedureId !== undefined;
    this.showModal = true;
    this.loadProcedures(procedureId);
  }

  private preselect(id: number): void {
    if (this.procedures.some(p => p.id === id)) {
      this.requestForm.patchValue({ procedureId: id });
    } else {
      this.lockedProcedure = false;
      this.proceduresError = 'Ese trámite ya no está disponible. Elige otro de la lista.';
    }
  }

  closeModal(): void {
    this.showModal = false;
    this.formError = null;
  }

  loadProcedures(preselectId?: number): void {
    this.proceduresLoading = true;
    this.proceduresError = null;

    this.catalogService.list()
      .pipe(
        finalize(() => {
          this.proceduresLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          this.procedures = (Array.isArray(data) ? data : []).filter(p => p.active);
          if (preselectId !== undefined) {
            this.preselect(preselectId);
          }
        },
        error: (err) => {
          console.error('Error al cargar el catálogo:', err);
          this.procedures = [];
          this.proceduresError = this.errorMessage(err, 'No se pudieron cargar los tipos de trámite.');
        }
      });
  }

  /**
   * Carga las solicitudes. El backend decide qué ve cada rol (un Cliente recibe solo
   * las suyas), así que aquí no se filtra nada: la autorización no vive en la pantalla.
   */
  fetchRequests(): void {
    this.isLoading = true;
    this.pageError = null;

    this.http.get<any[]>(this.apiUrl)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          const rawList = Array.isArray(data) ? data : [];

          this.requestsList = rawList.map(item => {
            let formattedDate = 'Sin Fecha';
            if (item && item.createdAt) {
              formattedDate = String(item.createdAt).replace('T', ' ').split('.')[0];
            }

            return {
              id: item?.id ?? 0,
              type: item?.type ?? 'Sin Tipo',
              description: item?.description ?? 'Sin Descripción',
              answers: Array.isArray(item?.answers) ? item.answers : [],
              status: item?.status ?? 'INGRESADO',
              createdAt: formattedDate,
              userId: item?.userId || item?.userEmail || item?.createdBy || null,
              userEmail: item?.requesterEmail || item?.userEmail || item?.userId || 'Vecino Anónimo'
            };
          });

          this.buildFilterOptions();
          this.applyFilters();
        },
        error: (err) => {
          console.error('Error al conectar con la API:', err);
          this.pageError = this.errorMessage(err, 'No se pudieron cargar las solicitudes.');
        }
      });
  }

  /** Valores de los desplegables de tipo y solicitante, tomados de las solicitudes cargadas. */
  private buildFilterOptions(): void {
    const distinctSorted = (values: (string | null | undefined)[]): string[] =>
      [...new Set(values.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'es'));

    this.typeOptions = distinctSorted(this.requestsList.map(r => r.type));
    this.requesterOptions = distinctSorted(this.requestsList.map(r => r.userEmail));
  }

  /** Aplica búsqueda y filtros sobre la lista completa y recalcula la página visible. */
  applyFilters(): void {
    // "#108" y "108" buscan lo mismo
    const term = normalizeText(this.searchTerm).replace(/^#/, '');

    this.filteredRequests = this.requestsList.filter(r => {
      if (term) {
        const matches = String(r.id ?? '').includes(term)
          || normalizeText(r.userEmail).includes(term)
          || normalizeText(r.description).includes(term);
        if (!matches) return false;
      }
      if (this.statusFilter && r.status !== this.statusFilter) return false;
      if (this.typeFilter && r.type !== this.typeFilter) return false;
      if (this.requesterFilter && r.userEmail !== this.requesterFilter) return false;

      if (this.dateFrom || this.dateTo) {
        // createdAt llega como "yyyy-MM-dd HH:mm:ss"; el día son los 10 primeros caracteres
        const day = r.createdAt.slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
        if (this.dateFrom && day < this.dateFrom) return false;
        if (this.dateTo && day > this.dateTo) return false;
      }
      return true;
    });

    this.updatePage();
  }

  /** Recorta la lista filtrada a la página actual (y corrige la página si quedó fuera de rango). */
  private updatePage(): void {
    const totalPages = Math.max(1, Math.ceil(this.filteredRequests.length / this.pageSize));
    if (this.page > totalPages) {
      this.page = totalPages;
    }
    const start = (this.page - 1) * this.pageSize;
    this.pagedRequests = this.filteredRequests.slice(start, start + this.pageSize);
  }

  /** Cambió la búsqueda o algún filtro: se vuelve a la primera página. */
  onFilterChange(): void {
    this.page = 1;
    this.applyFilters();
  }

  onPageChange(page: number): void {
    this.page = page;
    this.updatePage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.page = 1;
    this.updatePage();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
    this.typeFilter = '';
    this.requesterFilter = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.onFilterChange();
  }

  trackById(_: number, item: RequestModel): number | undefined {
    return item.id;
  }

  onSubmit(): void {
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }
    if (this.answersMissing.length > 0) {
      this.answersTouched = true;
      return;
    }
    if (this.isSaving) return;

    this.isSaving = true;
    this.formError = null;

    // El dueño de la solicitud lo determina el backend a partir del JWT; no se envía userId.
    // El RUT es opcional: solo se envía si se escribió, ya normalizado ("12345678-5").
    const citizenRut = normalizeRut(this.requestForm.value.citizenRut);
    const payload = {
      procedureId: this.requestForm.value.procedureId,
      ...(this.formFields.length > 0
        ? { answers: buildAnswers(this.formFields, this.answerValues) }
        : { description: String(this.requestForm.value.description).trim() }),
      ...(citizenRut ? { citizenRut } : {}),
      ...(this.isStaff ? { citizenEmail: String(this.requestForm.value.citizenEmail).trim() } : {})
    };

    this.http.post<{ id?: number }>(this.apiUrl, payload)
      .pipe(
        finalize(() => {
          this.isSaving = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (created) => {
          this.closeModal();
          this.requestForm.reset({ procedureId: null, description: '', citizenRut: '', citizenEmail: '' });
          this.answerValues = {};
          this.answersTouched = false;
          this.announceCreated(created?.id);
          this.fetchRequests();
        },
        error: (err) => {
          console.error('Error al guardar:', err);
          this.formError = this.errorMessage(err, 'Ocurrió un error al guardar la solicitud.');
        }
      });
  }

  /**
   * Tras ingresar una solicitud: el vecino recibe el comprobante en su dispositivo (descarga automática) y
   * por correo; cuando la ingresa el personal, el comprobante va al correo del vecino y no se descarga aquí.
   */
  private announceCreated(id?: number): void {
    if (this.isStaff) {
      this.pageNotice = 'Solicitud ingresada. Enviamos el comprobante al correo del vecino.';
      return;
    }
    this.pageNotice = 'Solicitud ingresada. Descargamos tu comprobante y también lo enviamos a tu correo.';
    if (id) {
      this.downloadDocument(id, 'INGRESO');
    }
  }

  /** Descarga el comprobante (INGRESO) o el certificado (RESOLUCION) de una solicitud. */
  downloadDocument(id: number | undefined, type: DocumentType): void {
    if (!id) return;
    this.pageError = null;
    this.documentService.download(id, type).subscribe({
      next: (blob) => saveBlob(blob, documentFileName(id, type)),
      error: (err) => {
        console.error('Error al descargar el documento:', err);
        this.pageNotice = null;
        this.pageError = this.documentErrorMessage(err);
        this.cdr.detectChanges();
      }
    });
  }

  /** El cuerpo del error llega como Blob, así que el mensaje se decide por el código HTTP. */
  private documentErrorMessage(err: any): string {
    if (err?.status === 0) {
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    }
    if (err?.status === 409) {
      return 'El certificado solo está disponible cuando la solicitud está resuelta.';
    }
    if (err?.status === 404) {
      return 'No se encontró la solicitud.';
    }
    return 'No se pudo descargar el documento. Inténtalo de nuevo.';
  }

  /** Comprueba que el código de un PDF sea auténtico (lo emitió este sistema y nadie lo alteró). */
  verifyDocument(): void {
    const code = this.verifyCode.trim();
    if (!code || this.verifying) return;
    this.verifying = true;
    this.verifyResult = null;
    this.verifyError = null;
    this.documentService.verify(code)
      .pipe(
        finalize(() => {
          this.verifying = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (result) => (this.verifyResult = result),
        error: (err) => {
          console.error('Error al verificar el documento:', err);
          this.verifyError = this.errorMessage(err, 'No se pudo verificar el documento.');
        }
      });
  }

  updateStatus(id?: number, newStatus?: string): void {
    if (!id || !newStatus || this.isUpdating) return;

    this.pageError = null;
    this.putStatus(id, { status: newStatus }).subscribe({
      next: () => {
        this.fetchRequests();
      },
      error: (err) => {
        console.error('Error al actualizar estado:', err);
        this.pageError = this.errorMessage(err, 'Error al actualizar el estado de la solicitud.');
      }
    });
  }

  /** Envía el cambio de estado y mantiene el indicador de petición en curso. */
  private putStatus(
    id: number,
    body: { status: string; reason?: string; crew?: Record<string, string> }
  ): Observable<unknown> {
    this.isUpdating = true;
    return this.http.put(`${this.apiUrl}/${id}/status`, body).pipe(
      finalize(() => {
        this.isUpdating = false;
        this.cdr.detectChanges();
      })
    );
  }

  /** Se puede rechazar mientras la solicitud no esté en terreno ni en un estado final. */
  canReject(item: RequestModel): boolean {
    return item.status === 'INGRESADO' || item.status === 'ADMITIDO' || item.status === 'EN_GESTION';
  }

  openReject(item: RequestModel): void {
    this.rejectTarget = item;
    this.rejectReason = '';
    this.rejectError = null;
  }

  closeReject(): void {
    this.rejectTarget = null;
    this.rejectReason = '';
    this.rejectError = null;
  }

  /** El motivo es obligatorio: sin él el botón queda deshabilitado y el backend también lo exige (400). */
  get rejectReasonValid(): boolean {
    const reason = this.rejectReason.trim();
    return reason.length > 0 && reason.length <= this.reasonMaxLength;
  }

  confirmReject(): void {
    const target = this.rejectTarget;
    if (!target?.id || !this.rejectReasonValid || this.isUpdating) return;

    this.rejectError = null;
    this.putStatus(target.id, { status: 'RECHAZADO', reason: this.rejectReason.trim() }).subscribe({
      next: () => {
        this.closeReject();
        this.fetchRequests();
      },
      error: (err) => {
        console.error('Error al rechazar:', err);
        this.rejectError = this.errorMessage(err, 'No se pudo rechazar la solicitud.');
      }
    });
  }

  openCancel(item: RequestModel): void {
    this.cancelTarget = item;
    this.cancelReason = '';
    this.cancelError = null;
  }

  closeCancel(): void {
    this.cancelTarget = null;
    this.cancelReason = '';
    this.cancelError = null;
  }

  get cancelReasonValid(): boolean {
    const reason = this.cancelReason.trim();
    return reason.length > 0 && reason.length <= this.reasonMaxLength;
  }

  /** La cuadrilla no pudo cumplir la tarea: vuelve a gestión (EN_TERRENO a EN_GESTION) con el motivo. */
  confirmCancel(): void {
    const target = this.cancelTarget;
    if (!target?.id || !this.cancelReasonValid || this.isUpdating) return;

    this.cancelError = null;
    this.putStatus(target.id, { status: 'EN_GESTION', reason: this.cancelReason.trim() }).subscribe({
      next: () => {
        this.closeCancel();
        this.fetchRequests();
      },
      error: (err) => {
        console.error('Error al cancelar en terreno:', err);
        this.cancelError = this.errorMessage(err, 'No se pudo cancelar la visita en terreno.');
      }
    });
  }

  private emptyCrew(): CrewForm {
    return { name: '', members: '', vehiclePlate: '', vehicleType: '', contactPhone: '', email: '' };
  }

  openCrew(item: RequestModel): void {
    this.crewTarget = item;
    this.crew = this.emptyCrew();
    this.crewError = null;
  }

  closeCrew(): void {
    this.crewTarget = null;
    this.crew = this.emptyCrew();
    this.crewError = null;
  }

  /** Nombre, integrantes, patente y correo son obligatorios (el backend también los exige con 400). */
  get crewValid(): boolean {
    return this.crew.name.trim().length > 0
      && this.crew.members.trim().length > 0
      && this.crew.vehiclePlate.trim().length > 0
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.crew.email.trim());
  }

  confirmCrew(): void {
    const target = this.crewTarget;
    if (!target?.id || !this.crewValid || this.isUpdating) return;

    this.crewError = null;
    const crew = {
      name: this.crew.name.trim(),
      members: this.crew.members.trim(),
      vehiclePlate: this.crew.vehiclePlate.trim(),
      vehicleType: this.crew.vehicleType.trim(),
      contactPhone: this.crew.contactPhone.trim(),
      email: this.crew.email.trim()
    };
    this.putStatus(target.id, { status: 'EN_TERRENO', crew }).subscribe({
      next: () => {
        this.closeCrew();
        this.fetchRequests();
      },
      error: (err) => {
        console.error('Error al asignar cuadrilla:', err);
        this.crewError = this.errorMessage(err, 'No se pudo enviar la solicitud a terreno.');
      }
    });
  }

  /** Línea con los datos de la cuadrilla de un cambio del historial; vacía si no hay (vecino u otros cambios). */
  crewSummary(change: StatusChange): string {
    if (!change.crewName) return '';
    const parts = [change.crewName, change.crewMembers, change.crewVehiclePlate, change.crewVehicleType, change.crewPhone];
    return parts.filter(part => !!part).join(' · ');
  }

  openHistory(item: RequestModel): void {
    if (!item.id) return;
    this.historyTarget = item;
    this.historyItems = [];
    this.historyError = null;
    this.historyLoading = true;

    this.http.get<StatusChange[]>(`${this.apiUrl}/${item.id}/history`)
      .pipe(
        finalize(() => {
          this.historyLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          this.historyItems = (Array.isArray(data) ? data : []).map(change => ({
            ...change,
            changedAt: change.changedAt ? String(change.changedAt).replace('T', ' ').split('.')[0] : ''
          }));
        },
        error: (err) => {
          console.error('Error al cargar el historial:', err);
          this.historyError = this.errorMessage(err, 'No se pudo cargar el historial.');
        }
      });
  }

  closeHistory(): void {
    this.historyTarget = null;
    this.historyItems = [];
    this.historyError = null;
  }

  /** Nombre del estado tal como se muestra al usuario. */
  statusLabel(status: string | null | undefined): string {
    return statusLabel(status);
  }

  /** Fecha como dd/mm/aaaa hh:mm. */
  displayDate(value: string | null | undefined): string {
    return displayDate(value);
  }

  /** Texto del botón con el siguiente paso del proceso; vacío si la solicitud ya no tiene siguiente paso. */
  primaryLabel(item: RequestModel): string {
    switch (item.status) {
      case 'INGRESADO': return 'Admitir';
      case 'ADMITIDO': return 'Iniciar gestión';
      case 'EN_GESTION': return 'Enviar a terreno';
      case 'EN_TERRENO': return 'Marcar como resuelta';
      default: return '';
    }
  }

  /** Ejecuta el siguiente paso del proceso (el de {@link #primaryLabel}). */
  runPrimary(item: RequestModel): void {
    switch (item.status) {
      case 'INGRESADO': this.updateStatus(item.id, 'ADMITIDO'); break;
      case 'ADMITIDO': this.updateStatus(item.id, 'EN_GESTION'); break;
      case 'EN_GESTION': this.openCrew(item); break;
      case 'EN_TERRENO': this.updateStatus(item.id, 'RESUELTO'); break;
    }
  }

  /** Abre o cierra el menú de la fila; se dibuja junto al botón, hacia arriba si abajo no hay espacio. */
  toggleMenu(item: RequestModel, event: Event): void {
    event.stopPropagation();
    if (this.menuItem?.id === item.id) {
      this.closeMenu();
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    const opensUp = window.innerHeight - rect.bottom < 240;
    this.menuPos = opensUp
      ? { bottom: window.innerHeight - rect.top + 4, right }
      : { top: rect.bottom + 4, right };
    this.menuItem = item;
  }

  @HostListener('document:click')
  @HostListener('window:scroll')
  @HostListener('window:resize')
  closeMenu(): void {
    this.menuItem = null;
  }

  /** Escape cierra el menú o la ventana que esté abierta. */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuItem) { this.closeMenu(); return; }
    if (this.showModal) { this.closeModal(); return; }
    if (this.rejectTarget) { this.closeReject(); return; }
    if (this.crewTarget) { this.closeCrew(); return; }
    if (this.cancelTarget) { this.closeCancel(); return; }
    if (this.historyTarget) { this.closeHistory(); }
  }

  toggleVerify(): void {
    this.showVerify = !this.showVerify;
  }

  /** Quién hizo el cambio: el personal ve nombre y correo; el vecino, solo el rol. */
  changedByLabel(change: StatusChange): string {
    const who = change.changedByName || change.changedByEmail;
    return who ? `${who} (${change.changedByRole ?? 'Sin rol'})` : (change.changedByRole ?? 'Sin dato');
  }

  /** Mensaje del servidor si lo hay (409 sin cupo o transición inválida, 400 validación...), o uno genérico. */
  private errorMessage(err: any, fallback: string): string {
    if (err?.status === 0) {
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    }
    return err?.error?.message || fallback;
  }
}
