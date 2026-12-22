import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { TabsPage } from './tabs.page';

const routes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      { path: '', redirectTo: 'reportes', pathMatch: 'full' },
      {
        path: 'reportes',
        loadChildren: () => import('../reports/reports.module').then((m) => m.ReportsPageModule),
      },
      {
        path: 'nuevo',
        loadChildren: () =>
          import('../new-report/new-report.module').then((m) => m.NewReportPageModule),
      },
      {
        path: 'resumen',
        loadChildren: () =>
          import('../summary/summary.module').then((m) => m.SummaryPageModule),
      },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class TabsPageRoutingModule {}

@NgModule({
  declarations: [TabsPage],
  imports: [SharedModule, TabsPageRoutingModule],
})
export class TabsPageModule {}
