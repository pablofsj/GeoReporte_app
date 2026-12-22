import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { NewReportPage } from './new-report.page';

const routes: Routes = [{ path: '', component: NewReportPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class NewReportPageRoutingModule {}

@NgModule({
  declarations: [NewReportPage],
  imports: [SharedModule, NewReportPageRoutingModule],
})
export class NewReportPageModule {}
