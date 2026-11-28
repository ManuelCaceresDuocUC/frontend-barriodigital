/** Nombre de un estado de solicitud tal como se muestra al usuario (el valor técnico del backend no se muestra). */
export function statusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'INGRESADO': return 'Ingresada';
    case 'ADMITIDO': return 'Admitida';
    case 'EN_GESTION': return 'En gestión';
    case 'EN_TERRENO': return 'En terreno';
    case 'RESUELTO': return 'Resuelta';
    case 'RECHAZADO': return 'Rechazada';
    case null:
    case undefined:
    case '':
      return 'Ingreso';
    default:
      return status.replace(/_/g, ' ');
  }
}

/** "2026-11-28 18:20:33" o "2026-11-28T18:20:33" -> "28/11/2026 18:20"; si el formato es otro, se muestra tal cual. */
export function displayDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(value ?? '');
  return match ? `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}` : (value ?? '');
}
