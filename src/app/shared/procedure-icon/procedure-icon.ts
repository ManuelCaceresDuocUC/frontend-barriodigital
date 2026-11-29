import { Component, Input, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { iconFor } from '../../utils/procedure-icons';

/** Dibuja el icono de un trámite a partir de su clave. El color sale de `color` del contenedor. */
@Component({
  selector: 'app-procedure-icon',
  standalone: true,
  template: `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" [innerHTML]="markup"></svg>`,
  styles: [`
    :host { display: inline-flex; width: 2.5rem; height: 2.5rem; color: var(--brand); --icon-tint: var(--brand-tint); }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
    svg ::ng-deep .t { fill: var(--icon-tint); }
  `]
})
export class ProcedureIcon {
  private readonly sanitizer = inject(DomSanitizer);
  markup: SafeHtml = this.build(null);

  @Input() set name(value: string | null | undefined) {
    this.markup = this.build(value);
  }

  // El contenido sale de PROCEDURE_ICONS (constantes del código), nunca de datos del usuario.
  private build(key: string | null | undefined): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(iconFor(key).svg);
  }
}
