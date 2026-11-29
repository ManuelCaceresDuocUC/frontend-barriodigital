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

/** Zona en la que se muestran las fechas de la aplicación. */
const DISPLAY_ZONE = 'America/Santiago';

const FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: DISPLAY_ZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});

/**
 * Las fechas que entrega la API vienen en UTC y marcadas con «Z» (u otro desfase). Las pasa a hora de Chile
 * con el formato «aaaa-mm-dd hh:mm:ss». Una fecha sin zona se devuelve igual, solo cambiando la «T» por un espacio.
 */
export function toLocalDateTime(value: string | null | undefined): string {
  const text = String(value ?? '');
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      const p = Object.fromEntries(FORMATTER.formatToParts(date).map(x => [x.type, x.value]));
      return `${p['year']}-${p['month']}-${p['day']} ${p['hour']}:${p['minute']}:${p['second']}`;
    }
  }
  return text.replace('T', ' ').split('.')[0];
}

/** "2026-11-28 18:20:33" o "2026-11-28T18:20:33" -> "28/11/2026 18:20"; una fecha con «Z» se pasa a hora de Chile; si el formato es otro, se muestra tal cual. */
export function displayDate(value: string | null | undefined): string {
  const local = toLocalDateTime(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(local);
  return match ? `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}` : local;
}
