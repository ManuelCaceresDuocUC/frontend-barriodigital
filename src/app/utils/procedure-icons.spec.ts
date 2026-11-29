import { DEFAULT_ICON, ICON_KEYS, iconFor } from './procedure-icons';

describe('procedure-icons', () => {
  it('la galería tiene los 16 iconos que acepta el catálogo', () => {
    expect(ICON_KEYS.length).toBe(16);
    expect(ICON_KEYS).toContain(DEFAULT_ICON);
  });

  it('una clave desconocida o vacía usa el icono genérico', () => {
    expect(iconFor('no-existe')).toBe(iconFor(DEFAULT_ICON));
    expect(iconFor(null)).toBe(iconFor(DEFAULT_ICON));
  });
});
