import { groupByCategory } from './tramites';
import { ProcedureType } from '../../services/catalog.service';

function proc(id: number, name: string, category: string, requirements = ''): ProcedureType {
  return { id, name, requirements, dailyQuota: 5, active: true, category, fields: [], icon: null };
}

describe('groupByCategory', () => {
  const all = [
    proc(1, 'Poda de árbol', 'Aseo'),
    proc(2, 'Resalto', 'Tránsito'),
    proc(3, 'Luminaria', 'Alumbrado', 'Dirección exacta'),
    proc(4, 'Paso peatonal', 'Tránsito')
  ];

  it('agrupa por categoría en orden alfabético y ordena los trámites por nombre', () => {
    const groups = groupByCategory(all, '');
    expect(groups.map(g => g.category)).toEqual(['Alumbrado', 'Aseo', 'Tránsito']);
    expect(groups[2].procedures.map(p => p.name)).toEqual(['Paso peatonal', 'Resalto']);
  });

  it('busca sin distinguir tildes ni mayúsculas, también en categoría y requisitos', () => {
    expect(groupByCategory(all, 'ARBOL').map(g => g.category)).toEqual(['Aseo']);
    expect(groupByCategory(all, 'transito')[0].procedures.length).toBe(2);
    expect(groupByCategory(all, 'direccion')[0].procedures[0].name).toBe('Luminaria');
  });

  it('sin coincidencias no deja grupos', () => {
    expect(groupByCategory(all, 'zzz')).toEqual([]);
  });
});
