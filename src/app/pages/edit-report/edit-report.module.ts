import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { EditReportPage } from './edit-report.page';

const routes: Routes = [{ path: '', component: EditReportPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class EditReportPageRoutingModule {}

@NgModule({
  declarations: [EditReportPage],
  imports: [SharedModule, EditReportPageRoutingModule],
})
export class EditReportPageModule {}
