import { ProcedureField } from '../services/catalog.service';

/** Lo que el vecino escribió o marcó en el formulario de un trámite, por clave de campo. */
export type AnswerValues = Record<string, string | boolean | null | undefined>;

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

/** Títulos de los campos obligatorios que faltan (una casilla obligatoria debe estar marcada). */
export function missingRequired(fields: readonly ProcedureField[], values: AnswerValues): string[] {
  return fields
    .filter(f => f.required)
    .filter(f => (f.type === 'CHECKBOX' ? values[f.key] !== true : isEmpty(values[f.key])))
    .map(f => f.label);
}

/**
 * Respuestas listas para enviar: solo los campos del trámite, sin los vacíos. Las casillas siempre van
 * (marcada o no); el servidor vuelve a validar todo.
 */
export function buildAnswers(fields: readonly ProcedureField[], values: AnswerValues): Record<string, string | boolean> {
  const answers: Record<string, string | boolean> = {};
  for (const f of fields) {
    const value = values[f.key];
    if (f.type === 'CHECKBOX') {
      answers[f.key] = value === true;
    } else if (!isEmpty(value)) {
      answers[f.key] = String(value).trim();
    }
  }
  return answers;
}
