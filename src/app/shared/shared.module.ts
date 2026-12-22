import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { MenuComponent } from './menu/menu.component';
import { ReportFormComponent } from './report-form/report-form.component';

@NgModule({
  declarations: [MenuComponent, ReportFormComponent],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, IonicModule],
  exports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    MenuComponent,
    ReportFormComponent,
  ],
})
export class SharedModule {}
