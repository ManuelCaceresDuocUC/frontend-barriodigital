import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { CatalogService, ProcedureType } from '../../services/catalog.service';
import { httpErrorMessage } from '../../utils/http-error';
import { normalizeText } from '../../utils/text';
import { ProcedureIcon } from '../../shared/procedure-icon/procedure-icon';

interface CategoryGroup {
  category: string;
  procedures: ProcedureType[];
}

/** Trámites que el vecino puede solicitar, agrupados por categoría. Elegir uno abre su formulario. */
@Component({
  selector: 'app-tramites',
  standalone: true,
  imports: [CommonModule, FormsModule, ProcedureIcon],
  templateUrl: './tramites.html',
  styleUrls: ['./tramites.scss']
})
export class Tramites implements OnInit {
  procedures: ProcedureType[] = [];
  groups: CategoryGroup[] = [];
  searchTerm = '';
  isLoading = false;
  error: string | null = null;

  constructor(
    private catalogService: CatalogService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.error = null;
    this.catalogService.list()
      .pipe(finalize(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: (data) => {
          this.procedures = (Array.isArray(data) ? data : []).filter(p => p.active);
          this.applyFilter();
        },
        error: (err) => {
          this.procedures = [];
          this.groups = [];
          this.error = httpErrorMessage(err, 'No se pudieron cargar los trámites.');
        }
      });
  }

  applyFilter(): void {
    this.groups = groupByCategory(this.procedures, this.searchTerm);
  }

  /** Lleva a Solicitudes con el formulario de este trámite ya abierto. */
  choose(procedure: ProcedureType): void {
    this.router.navigate(['/requests'], { queryParams: { nuevo: procedure.id } });
  }

  trackById(_: number, p: ProcedureType): number {
    return p.id;
  }
}

/** Agrupa por categoría (orden alfabético) y filtra por nombre, categoría o requisitos. */
export function groupByCategory(procedures: ProcedureType[], search: string): CategoryGroup[] {
  const term = normalizeText(search);
  const byCategory = new Map<string, ProcedureType[]>();
  for (const p of procedures) {
    if (term && !(normalizeText(p.name).includes(term) || normalizeText(p.category).includes(term)
        || normalizeText(p.requirements).includes(term))) {
      continue;
    }
    const list = byCategory.get(p.category) ?? [];
    list.push(p);
    byCategory.set(p.category, list);
  }
  return [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([category, list]) => ({
      category,
      procedures: list.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    }));
}
