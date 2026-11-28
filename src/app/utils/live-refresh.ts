/**
 * Cada cuántos milisegundos se refrescan las pantallas "en vivo" (Reportería y Auditoría).
 *
 * Es polling: el navegador consulta al backend a intervalos fijos. Valores más bajos se ven más
 * fluidos pero multiplican las consultas al BFF, a los microservicios y a Oracle.
 */
export const LIVE_REFRESH_MS = 2000;
