import { Component, OnDestroy, OnInit } from '@angular/core';
import { ExportFilters, ReportRun, ReportsService } from '@mzima-client/sdk';
import { Subscription, interval, of } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';
import { saveBlob } from '../download';

/** Start an export of all reports, follow it until it finishes, download it. */
@Component({
  selector: 'app-reporting-exports-tab',
  templateUrl: './exports-tab.component.html',
})
export class ExportsTabComponent implements OnInit, OnDestroy {
  public format: 'csv' | 'xlsx' = 'xlsx';
  public from = '';
  public to = '';
  public channels: string[] = [];
  public includeArchived = false;
  public readonly channelOptions = ['sms', 'web', 'imported'];

  public runs: ReportRun[] = [];
  public starting = false;
  public error = '';
  private polls: Subscription[] = [];

  constructor(private reports: ReportsService) {}

  ngOnInit(): void {
    this.loadRuns();
  }

  ngOnDestroy(): void {
    this.polls.forEach((p) => p.unsubscribe());
  }

  toggleChannel(channel: string, on: boolean): void {
    this.channels = on
      ? [...this.channels.filter((c) => c !== channel), channel]
      : this.channels.filter((c) => c !== channel);
  }

  loadRuns(): void {
    this.reports.listRuns().subscribe({
      next: (r) => {
        this.runs = r.results;
        this.runs.filter((x) => this.inProgress(x)).forEach((x) => this.follow(x.id));
      },
      error: () => (this.error = 'reporting.exports.load_failed'),
    });
  }

  start(): void {
    this.error = '';
    this.starting = true;
    const filters: ExportFilters = {};
    if (this.from) filters.from = this.from;
    if (this.to) filters.to = this.to;
    if (this.channels.length) filters.channel = this.channels;
    if (this.includeArchived) filters.include_archived = true;

    this.reports.createExport(this.format, filters).subscribe({
      next: (run) => {
        this.starting = false;
        this.runs = [run, ...this.runs];
        this.follow(run.id);
      },
      error: (e) => {
        this.starting = false;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.exports.start_failed';
      },
    });
  }

  download(run: ReportRun): void {
    this.reports.downloadRun(run.id).subscribe({
      next: (blob) => saveBlob(blob, run.file_name || `reports-${run.id}.${run.format}`),
      error: () => (this.error = 'reporting.exports.download_failed'),
    });
  }

  inProgress(run: ReportRun): boolean {
    return run.status === 'queued' || run.status === 'running';
  }

  /** Poll every 2 s until the run is done or failed. */
  private follow(id: number): void {
    this.polls.push(
      interval(2000)
        .pipe(
          switchMap(() => this.reports.getRun(id).pipe(catchError(() => of(null)))),
          filter((run): run is ReportRun => !!run),
          filter((run) => {
            this.runs = this.runs.map((r) => (r.id === run.id ? run : r));
            return !this.inProgress(run);
          }),
          take(1),
        )
        .subscribe(),
    );
  }
}
