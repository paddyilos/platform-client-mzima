import { Component, OnInit } from '@angular/core';
import { ReportsService, StatusHistoryQuery, StatusHistoryRow } from '@mzima-client/sdk';
import { saveBlob } from '../download';

/** Every recorded change to a report's publish status and Incident Status. */
@Component({
  selector: 'app-reporting-history-tab',
  templateUrl: './history-tab.component.html',
})
export class HistoryTabComponent implements OnInit {
  public readonly pageSize = 50;
  public query: StatusHistoryQuery = { field: '', origin: '', post_id: '', from: '', to: '' };
  public rows: StatusHistoryRow[] = [];
  public total = 0;
  public offset = 0;
  public loading = false;
  public error = '';

  constructor(private reports: ReportsService) {}

  ngOnInit(): void {
    this.search();
  }

  search(offset = 0): void {
    this.offset = offset;
    this.loading = true;
    this.error = '';
    this.reports.statusHistory({ ...this.query, limit: this.pageSize, offset }).subscribe({
      next: (r) => {
        this.rows = r.results;
        this.total = r.meta.total;
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.history.load_failed';
      },
    });
  }

  previous(): void {
    this.search(Math.max(0, this.offset - this.pageSize));
  }

  next(): void {
    if (this.offset + this.pageSize < this.total) this.search(this.offset + this.pageSize);
  }

  downloadCsv(): void {
    this.reports.statusHistoryCsv(this.query).subscribe({
      next: (blob) => saveBlob(blob, 'status-history.csv'),
      error: () => (this.error = 'reporting.history.download_failed'),
    });
  }

  /** Baseline and mapping rows are not real events (see ushahidi-api REPORTING.md). */
  isEvent(row: StatusHistoryRow): boolean {
    return row.origin === 'live' || row.origin === 'recovered';
  }
}
