import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-edit-report',
  templateUrl: './edit-report.page.html',
  standalone: false,
  styleUrls: ['./edit-report.page.scss'],
})
export class EditReportPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly reportId = signal<string | null>(null);

  ngOnInit(): void {
    this.reportId.set(this.route.snapshot.paramMap.get('id'));
  }
}
