import { documentFileName } from './download';

describe('documentFileName', () => {
  it('usa el mismo nombre que arma el backend', () => {
    expect(documentFileName(15, 'INGRESO')).toBe('comprobante-ingreso-15.pdf');
    expect(documentFileName(15, 'RESOLUCION')).toBe('certificado-resolucion-15.pdf');
  });
});
