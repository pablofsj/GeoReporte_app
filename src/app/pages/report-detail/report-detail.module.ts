import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ReportDetailPage } from './report-detail.page';

const routes: Routes = [{ path: '', component: ReportDetailPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportDetailPageRoutingModule {}

@NgModule({
  declarations: [ReportDetailPage],
  imports: [SharedModule, ReportDetailPageRoutingModule],
})
export class ReportDetailPageModule {}
