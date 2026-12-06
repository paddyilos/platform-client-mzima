import { Component, OnDestroy, OnInit } from '@angular/core';
import { generalHelpers, ResponseResult, ReportsService } from '@mzima-client/sdk';
import { Permissions } from '@enums';
import { Subscription } from 'rxjs';
import { saveBlob } from '../download';
import { ReportFilterState } from '../filter-state.service';

const BAND_KEYS = ['lt_1d', 'd1_3', 'd3_7', 'd7_30', 'gt_30d'] as const;

/**
 * Response performance: time to verify and respond against PBO's targets,
 * and the backlog by age, by county or district. Uses the shared filters.
 */
@Component({
  selector: 'app-reporting-response-tab',
  templateUrl: './response-tab.component.html',
})
export class ResponseTabComponent implements OnInit, OnDestroy {
  public readonly bands = BAND_KEYS;
  public by: 'county' | 'district' | 'none' = 'county';
  public data: ResponseResult | null = null;
  public loading = false;
  public error = '';
  public message = '';
  public verifyHours = 24;
  public respondHours = 72;
  public readonly canManage = (
    localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}permissions`) || ''
  ).includes(Permissions.ManageReports);

  private sub?: Subscription;
  private request?: Subscription;

  constructor(private reports: ReportsService, private state: ReportFilterState) {}

  ngOnInit(): void {
    this.sub = this.state.values$.subscribe(() => this.run());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.request?.unsubscribe();
  }

  run(): void {
    this.request?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.request = this.reports.response({ ...this.state.queryString(), by: this.by }).subscribe({
      next: (d) => {
        this.data = d;
        this.verifyHours = d.targets.verify_hours;
        this.respondHours = d.targets.respond_hours;
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.response.load_failed';
      },
    });
  }

  csv(): void {
    this.reports.responseCsv({ ...this.state.queryString(), by: this.by }).subscribe({
      next: (blob) => saveBlob(blob, 'response-performance.csv'),
      error: () => (this.message = 'reporting.response.download_failed'),
    });
  }

  saveTargets(): void {
    this.message = '';
    this.reports
      .saveResponseTargets(Number(this.verifyHours), Number(this.respondHours))
      .subscribe({
        next: () => {
          this.message = 'reporting.response.targets_saved';
          this.run();
        },
        error: (e) =>
          (this.message = e?.error?.errors?.[0]?.message || 'reporting.response.targets_failed'),
      });
  }

  /** Number to show; an empty value (nothing measured) is a dash, never a zero. */
  fmt(v: number | null | undefined, suffix = ''): string {
    return v === null || v === undefined ? '—' : `${v}${suffix}`;
  }
}
