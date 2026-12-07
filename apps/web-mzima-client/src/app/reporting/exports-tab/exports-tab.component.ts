import { Component, OnDestroy, OnInit } from '@angular/core';
import { ExportFormat, ReportRun, ReportsService } from '@mzima-client/sdk';
import { Subscription } from 'rxjs';
import { ExportRunner } from '../export-runner.service';
import { ReportFilterState } from '../filter-state.service';

/** Start an export of all reports, follow it until it finishes, download it. */
@Component({
  selector: 'app-reporting-exports-tab',
  templateUrl: './exports-tab.component.html',
})
export class ExportsTabComponent implements OnInit, OnDestroy {
  public format: ExportFormat = 'xlsx';

  public runs: ReportRun[] = [];
  public starting = false;
  public error = '';
  private polls: Subscription[] = [];

  constructor(
    private reports: ReportsService,
    private state: ReportFilterState,
    private runner: ExportRunner,
  ) {}

  ngOnInit(): void {
    this.loadRuns();
  }

  ngOnDestroy(): void {
    this.polls.forEach((p) => p.unsubscribe());
  }

  loadRuns(): void {
    this.reports.listRuns().subscribe({
      next: (r) => {
        this.runs = r.results;
        this.runs.filter((x) => this.runner.inProgress(x)).forEach((x) => this.follow(x));
      },
      error: () => (this.error = 'reporting.exports.load_failed'),
    });
  }

  /** Exports the filters currently set in the filter bar (the same ones the reports use). */
  start(): void {
    this.error = '';
    this.starting = true;
    this.reports.createExport(this.format, this.state.query()).subscribe({
      next: (run) => {
        this.starting = false;
        this.runs = [run, ...this.runs];
        this.follow(run);
      },
      error: (e) => {
        this.starting = false;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.exports.start_failed';
      },
    });
  }

  download(run: ReportRun): void {
    this.runner.download(run).subscribe({
      error: () => (this.error = 'reporting.exports.download_failed'),
    });
  }

  inProgress(run: ReportRun): boolean {
    return this.runner.inProgress(run);
  }

  private follow(run: ReportRun): void {
    this.polls.push(
      this.runner.follow(run).subscribe((r) => {
        this.runs = this.runs.map((x) => (x.id === r.id ? r : x));
      }),
    );
  }
}
