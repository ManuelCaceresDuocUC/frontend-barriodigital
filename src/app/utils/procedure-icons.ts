/**
 * Galería de iconos de trámite. Las claves son las mismas que acepta el catálogo
 * (ProcedureIcons.ALLOWED en ms-barriodigital-catalog); si se agrega una, va en ambos lados.
 *
 * Cada dibujo usa una cuadrícula de 48 × 48: trazo en `currentColor` y relleno suave en
 * `var(--icon-tint)`, para que el color lo decida quien lo usa.
 */
export const DEFAULT_ICON = 'document';

export interface IconDef {
  label: string;
  /** Contenido del <svg> (solo formas; no se acepta nada que venga del usuario). */
  svg: string;
}

const T = 'class="t"';

export const PROCEDURE_ICONS: Record<string, IconDef> = {
  crosswalk: {
    label: 'Paso peatonal',
    svg: `<rect ${T} x="6" y="10" width="36" height="28" rx="4"/>
      <path d="M13 16v16M20 16v16M27 16v16M34 16v16" stroke-width="4.5"/>`
  },
  'speed-bump': {
    label: 'Resalto',
    svg: `<path ${T} d="M8 36c6 0 8-14 16-14s10 14 16 14z"/>
      <path d="M4 36h40M20 29l-2 7M28 29l2 7M24 22v14"/>`
  },
  'road-sign': {
    label: 'Señal vial',
    svg: `<circle ${T} cx="24" cy="17" r="11"/>
      <path d="M24 23V11M19 16l5-5 5 5M24 28v15"/>`
  },
  'bus-stop': {
    label: 'Paradero',
    svg: `<path ${T} d="M6 14h36l-3 7H9z"/>
      <path d="M11 21v19M37 21v19M6 40h36M15 32h18"/>`
  },
  parking: {
    label: 'Estacionamiento',
    svg: `<rect ${T} x="8" y="8" width="32" height="32" rx="7"/>
      <path d="M19 34V14h7a6 6 0 0 1 0 12h-7"/>`
  },
  streetlight: {
    label: 'Luminaria',
    svg: `<path d="M14 43V13q0-7 8-7h10M9 43h10"/>
      <path ${T} d="M27 12h10l-2.5 7h-5z"/>
      <path d="M32 24v4M25 23l-2 3M39 23l2 3"/>`
  },
  waste: {
    label: 'Aseo y escombros',
    svg: `<path ${T} d="M14 15h20l-2 27H16z"/>
      <path d="M9 15h30M19 15v-5h10v5M21 22v14M27 22v14"/>`
  },
  tree: {
    label: 'Árboles y áreas verdes',
    svg: `<circle ${T} cx="24" cy="18" r="12"/>
      <path d="M24 30v13M24 37l6-6M24 34l-5-5M17 43h14"/>`
  },
  shop: {
    label: 'Comercio',
    svg: `<path ${T} d="M8 19l3-11h26l3 11z"/>
      <path d="M8 19q4 5 8 0 4 5 8 0 4 5 8 0 4 5 8 0M10 25v17h28V25"/>
      <rect x="20" y="31" width="8" height="11"/>`
  },
  table: {
    label: 'Mesas y sillas',
    svg: `<ellipse ${T} cx="24" cy="19" rx="15" ry="5"/>
      <path d="M24 24v16M16 41h16"/>`
  },
  plaza: {
    label: 'Espacio público',
    svg: `<path d="M11 15h26M11 22h26M12 15v22M36 15v22"/>
      <path ${T} d="M7 29h34v4H7z"/>
      <path d="M12 33v8M36 33v8"/>`
  },
  water: {
    label: 'Agua potable',
    svg: `<path ${T} d="M24 6S11 21 11 29a13 13 0 0 0 26 0C37 21 24 6 24 6z"/>
      <path d="M17 31a7 7 0 0 0 7 7"/>`
  },
  home: {
    label: 'Vivienda',
    svg: `<path ${T} d="M10 22v19h28V22L24 10z"/>
      <path d="M5 25L24 8l19 17M20 41V30h8v11"/>`
  },
  certificate: {
    label: 'Certificado',
    svg: `<rect ${T} x="8" y="8" width="32" height="25" rx="3"/>
      <path d="M14 16h20M14 22h12"/>
      <circle cx="32" cy="34" r="6" fill="var(--icon-bg, #fff)"/>
      <path d="M28 39l-2 6 6-3 6 3-2-6"/>`
  },
  document: {
    label: 'Trámite general',
    svg: `<path ${T} d="M12 6h16l10 10v26H12z"/>
      <path d="M28 6v10h10M18 26h14M18 33h14"/>`
  },
  wrench: {
    label: 'Reparaciones',
    svg: `<path ${T} d="M31 8a10 10 0 0 0-9 13L8 35a4 4 0 0 0 5 5l14-14a10 10 0 0 0 13-9l-6 5-5-1-1-5z"/>`
  }
};

export const ICON_KEYS = Object.keys(PROCEDURE_ICONS);

/** Icono a dibujar para una clave; las desconocidas o vacías usan el genérico. */
export function iconFor(key: string | null | undefined): IconDef {
  return (key && PROCEDURE_ICONS[key]) || PROCEDURE_ICONS[DEFAULT_ICON];
}
