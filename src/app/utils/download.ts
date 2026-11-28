/** Nombre de archivo sugerido para un documento: el mismo que arma el backend. */
export function documentFileName(requestId: number, type: 'INGRESO' | 'RESOLUCION'): string {
  return `${type === 'INGRESO' ? 'comprobante-ingreso' : 'certificado-resolucion'}-${requestId}.pdf`;
}

/** Guarda un archivo en el dispositivo del usuario (descarga del navegador). */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Se libera después del clic para que el navegador alcance a iniciar la descarga.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
