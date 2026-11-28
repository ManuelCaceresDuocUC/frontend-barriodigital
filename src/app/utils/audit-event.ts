import { statusLabel } from './request-status';

/** Resumen legible de un mensaje de Kafka guardado por auditoría. */
export interface AuditSummary {
  title: string;
  detail?: string;
}

interface Crew {
  name?: string;
  members?: string;
  vehiclePlate?: string;
}

interface EventBody {
  eventType?: string;
  requestId?: number;
  procedureType?: string;
  fromStatus?: string;
  toStatus?: string;
  previousStatus?: string;
  status?: string;
  reason?: string;
  actorName?: string;
  actorRole?: string;
  crew?: Crew | null;
}

/** Nombre de cada registro de auditoría tal como se muestra al usuario. */
export function topicLabel(topic: string): string {
  switch (topic) {
    case 'requests.events': return 'Movimientos de solicitudes';
    case 'audit.timeline': return 'Acciones del personal';
    default: return topic;
  }
}

/** Convierte el JSON de un evento en una frase; si no se puede leer, devuelve el texto tal cual. */
export function summarizeEvent(topic: string, payload: string): AuditSummary {
  let body: EventBody;
  try {
    body = JSON.parse(payload) as EventBody;
  } catch {
    return { title: 'Mensaje no interpretable' };
  }
  const request = body.requestId != null ? `la solicitud N° ${body.requestId}` : 'una solicitud';

  if (topic === 'audit.timeline') {
    const who = body.actorName ? `${body.actorName}${body.actorRole ? ` (${body.actorRole})` : ''}` : 'El personal municipal';
    const details: string[] = [];
    if (body.reason) details.push(`Motivo: ${body.reason}`);
    if (body.crew?.name) {
      details.push(`Cuadrilla: ${body.crew.name}${body.crew.vehiclePlate ? `, patente ${body.crew.vehiclePlate}` : ''}`);
    }
    return {
      title: body.fromStatus
        ? `${who} pasó ${request} de ${statusLabel(body.fromStatus).toLowerCase()} a ${statusLabel(body.toStatus).toLowerCase()}`
        : `${who} ingresó ${request}`,
      detail: details.length ? details.join(' · ') : undefined
    };
  }

  const typeDetail = body.procedureType ? `Trámite: ${body.procedureType}` : undefined;
  if (body.eventType === 'REQUEST_CREATED') {
    return { title: `Se ingresó ${request}`, detail: typeDetail };
  }
  return {
    title: `Cambió el estado de ${request}: ${statusLabel(body.previousStatus ?? null)} → ${statusLabel(body.status)}`,
    detail: typeDetail
  };
}

/** JSON con sangría para mostrarlo; si no es JSON válido, el texto original. */
export function prettyJson(payload: string): string {
  try {
    return JSON.stringify(JSON.parse(payload), null, 2);
  } catch {
    return payload;
  }
}
