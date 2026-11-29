/**
 * Genera la clave de un campo a partir de su título («Número del poste» da «numeroDelPoste»).
 * Debe cumplir lo que exige el catálogo: empieza con minúscula, solo letras y números, hasta 40 caracteres.
 * Si la clave ya está en uso se agrega un número al final.
 */
export function fieldKeyFromLabel(label: string, taken: ReadonlySet<string>): string {
  const words = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  let base = words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
  if (!/^[a-z]/.test(base)) {
    base = 'campo' + base.charAt(0).toUpperCase() + base.slice(1);
  }
  base = base.slice(0, 36);

  let key = base;
  for (let n = 2; taken.has(key); n++) {
    key = base + n;
  }
  return key;
}
