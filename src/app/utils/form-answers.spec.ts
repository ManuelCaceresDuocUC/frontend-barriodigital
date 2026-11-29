import { ProcedureField } from '../services/catalog.service';
import { buildAnswers, missingRequired } from './form-answers';

const field = (key: string, type: ProcedureField['type'], required = false): ProcedureField =>
  ({ key, label: key.toUpperCase(), type, required, help: null, options: [] });

describe('form-answers', () => {
  const fields = [field('direccion', 'TEXT', true), field('dias', 'NUMBER'), field('acceso', 'CHECKBOX'),
    field('acepta', 'CHECKBOX', true)];

  it('informa los obligatorios que faltan, incluida una casilla sin marcar', () => {
    expect(missingRequired(fields, { direccion: '  ', acepta: false })).toEqual(['DIRECCION', 'ACEPTA']);
    expect(missingRequired(fields, { direccion: 'Calle 1', acepta: true })).toEqual([]);
  });

  it('envía solo los campos del trámite y sin vacíos', () => {
    const answers = buildAnswers(fields, { direccion: ' Calle 1 ', dias: '', acceso: true, otro: 'no va' });

    expect(answers).toEqual({ direccion: 'Calle 1', acceso: true, acepta: false });
  });
});
