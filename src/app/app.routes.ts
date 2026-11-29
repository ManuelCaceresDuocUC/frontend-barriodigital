import { Routes } from '@angular/router';
import { MsalGuard } from '@azure/msal-angular';
import { roleGuard } from './guards/role.guard';

import { LoginComponent } from './pages/login/login'; 
import { Dashboard } from './pages/dashboard/dashboard';
import { Requests } from './pages/requests/requests';
import { Catalog } from './pages/catalog/catalog';
import { Audit } from './pages/audit/audit';
import { Reports } from './pages/reports/reports';
import { Rabbit } from './pages/rabbit/rabbit';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  
  // Dashboard: Accesible para cualquier usuario autenticado
  { 
    path: 'dashboard', 
    component: Dashboard, 
    canActivate: [MsalGuard] 
  },
  
  // Gestión de Solicitudes: Cliente (crea), Operador (gestiona) y Admin
  { 
    path: 'requests', 
    component: Requests, 
    canActivate: [MsalGuard, roleGuard(['Cliente', 'Operador', 'Admin'])] 
  },
  
  // Trámites: Admin los administra; Operador los ve y ajusta sus cupos. El Cliente elige el trámite
  // al ingresar una solicitud.
  { 
    path: 'tramites', 
    component: Catalog, 
    canActivate: [MsalGuard, roleGuard(['Admin', 'Operador'])] 
  },
  { path: 'catalog', redirectTo: 'tramites', pathMatch: 'full' },
  
  // Reportería (KPIs): Exclusivo Admin
  { 
    path: 'reports', 
    component: Reports, 
    canActivate: [MsalGuard, roleGuard(['Admin'])] 
  },
  
  // Mensajería (RabbitMQ): Exclusivo Admin
  { 
    path: 'rabbit', 
    component: Rabbit, 
    canActivate: [MsalGuard, roleGuard(['Admin'])] 
  },
  
  // Auditoría (eventos de Kafka): Auditor y Admin
  { 
    path: 'audit', 
    component: Audit, 
    canActivate: [MsalGuard, roleGuard(['Auditor', 'Admin'])] 
  },
  
  { path: '**', redirectTo: 'login' }
];
