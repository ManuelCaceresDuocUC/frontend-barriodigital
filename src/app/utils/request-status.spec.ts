import { displayDate, statusLabel, toLocalDateTime } from './request-status';

describe('request-status', () => {
  it('traduce cada estado a su nombre legible', () => {
    expect(statusLabel('INGRESADO')).toBe('Ingresada');
    expect(statusLabel('ADMITIDO')).toBe('Admitida');
    expect(statusLabel('EN_GESTION')).toBe('En gestión');
    expect(statusLabel('EN_TERRENO')).toBe('En terreno');
    expect(statusLabel('RESUELTO')).toBe('Resuelta');
    expect(statusLabel('RECHAZADO')).toBe('Rechazada');
  });

  it('usa "Ingreso" cuando no hay estado anterior', () => {
    expect(statusLabel(null)).toBe('Ingreso');
    expect(statusLabel(undefined)).toBe('Ingreso');
  });

  it('deja legible un estado desconocido', () => {
    expect(statusLabel('EN_REVISION')).toBe('EN REVISION');
  });

  it('formatea fechas como dd/mm/aaaa hh:mm', () => {
    expect(displayDate('2026-11-28 18:20:33')).toBe('28/11/2026 18:20');
    expect(displayDate('2026-11-28T18:20:33.123')).toBe('28/11/2026 18:20');
  });

  it('devuelve el texto original si no es una fecha conocida', () => {
    expect(displayDate('Sin Fecha')).toBe('Sin Fecha');
    expect(displayDate(null)).toBe('');
  });

  it('pasa una fecha UTC marcada con Z a hora de Chile (verano e invierno)', () => {
    expect(toLocalDateTime('2026-11-29T03:15:42Z')).toBe('2026-11-29 00:15:42');
    expect(toLocalDateTime('2026-07-10T03:15:42Z')).toBe('2026-07-09 23:15:42');
    expect(displayDate('2026-11-29T03:15:42Z')).toBe('29/11/2026 00:15');
  });

  it('cambia el día cuando la hora de Chile cae antes de la medianoche UTC', () => {
    expect(toLocalDateTime('2026-11-29T01:30:00Z').slice(0, 10)).toBe('2026-11-28');
  });

  it('una fecha sin zona se deja como llega', () => {
    expect(toLocalDateTime('2026-11-28T18:20:33.123')).toBe('2026-11-28 18:20:33');
  });
});
