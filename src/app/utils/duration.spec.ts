import { formatDuration } from './duration';

describe('formatDuration', () => {
  it('escribe minutos, horas y días', () => {
    expect(formatDuration(0.2)).toBe('menos de 1 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(130)).toBe('2 h 10 min');
    expect(formatDuration(1440)).toBe('1 d');
    expect(formatDuration(1620)).toBe('1 d 3 h');
  });

  it('muestra una raya cuando no hay dato', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(undefined)).toBe('—');
  });
});
