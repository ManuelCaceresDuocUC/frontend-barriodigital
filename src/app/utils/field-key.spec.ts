import { fieldKeyFromLabel } from './field-key';

describe('fieldKeyFromLabel', () => {
  it('convierte el título en una clave camelCase sin tildes', () => {
    expect(fieldKeyFromLabel('Número del poste', new Set())).toBe('numeroDelPoste');
    expect(fieldKeyFromLabel('Dirección', new Set())).toBe('direccion');
  });

  it('evita claves repetidas agregando un número', () => {
    expect(fieldKeyFromLabel('Dirección', new Set(['direccion']))).toBe('direccion2');
    expect(fieldKeyFromLabel('Dirección', new Set(['direccion', 'direccion2']))).toBe('direccion3');
  });

  it('siempre empieza con una letra minúscula', () => {
    expect(fieldKeyFromLabel('2 ruedas', new Set())).toMatch(/^[a-z][a-zA-Z0-9]*$/);
    expect(fieldKeyFromLabel('¿Cuántos?', new Set())).toBe('cuantos');
  });

  it('respeta el máximo de 40 caracteres', () => {
    const key = fieldKeyFromLabel('una pregunta extremadamente larga que sigue y sigue y sigue', new Set());
    expect(key.length).toBeLessThanOrEqual(40);
  });
});
