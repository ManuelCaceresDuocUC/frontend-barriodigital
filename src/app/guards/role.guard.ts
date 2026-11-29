import { inject } from '@angular/core';
import { Router, CanActivateFn, CanMatchFn } from '@angular/router';
import { AuthService, Role } from '../services/auth.service';

export const roleGuard = (allowedRoles: Role[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.hasAnyRole(allowedRoles)) {
      return true;
    }

    router.navigate(['/unauthorized']);
    return false;
  };
};
/**
 * Igual que roleGuard, pero para elegir entre rutas con la misma URL: si el rol no corresponde la
 * ruta simplemente no coincide (no redirige) y se prueba la siguiente.
 */
export const roleMatch = (allowedRoles: Role[]): CanMatchFn => {
  return () => inject(AuthService).hasAnyRole(allowedRoles);
};
