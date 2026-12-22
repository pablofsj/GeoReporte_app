import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ReportsPage } from './reports.page';

const routes: Routes = [{ path: '', component: ReportsPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportsPageRoutingModule {}

@NgModule({
  declarations: [ReportsPage],
  imports: [SharedModule, ReportsPageRoutingModule],
})
export class ReportsPageModule {}
