import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'tabs/reportes',
    pathMatch: 'full',
  },
  {
    path: 'tabs',
    loadChildren: () => import('./pages/tabs/tabs.module').then((m) => m.TabsPageModule),
  },
  {
    path: 'reporte/:id/editar',
    loadChildren: () =>
      import('./pages/edit-report/edit-report.module').then((m) => m.EditReportPageModule),
  },
  {
    path: 'reporte/:id',
    loadChildren: () =>
      import('./pages/report-detail/report-detail.module').then((m) => m.ReportDetailPageModule),
  },
  {
    path: '**',
    redirectTo: 'tabs/reportes',
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
