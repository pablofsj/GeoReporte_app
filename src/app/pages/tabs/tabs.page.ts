import { Component, inject } from '@angular/core';
import { ReportsService } from '../../services/reports.service';

@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  standalone: false,
  styleUrls: ['./tabs.page.scss'],
})
export class TabsPage {
  readonly reports = inject(ReportsService);
}
