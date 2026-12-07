import { Component, OnDestroy, OnInit } from '@angular/core';
import { generalHelpers } from '@mzima-client/sdk';
import {
  CompareResult,
  ExportFormat,
  ReportDefinition,
  ReportResult,
  ReportRun,
  ReportType,
  ReportsService,
} from '@mzima-client/sdk';
import { Permissions } from '@enums';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, forkJoin } from 'rxjs';
import { ExportRunner } from '../export-runner.service';
import { ReportFilterState } from '../filter-state.service';

type Place = { name: string; value: number };

/**
 * The standard reports: reports by place, category, channel and status, and a
 * period comparison. One filter set (ReportFilterState) drives the figures,
 * the saved report and the export, so an export matches what is on screen.
 */
@Component({
  selector: 'app-reporting-reports-tab',
  templateUrl: './reports-tab.component.html',
})
export class ReportsTabComponent implements OnInit, OnDestroy {
  public readonly types: ReportType[] = ['place', 'category', 'channel', 'status', 'compare'];
  public type: ReportType = 'place';
  public level: 'county' | 'district' = 'county';
  public basis: 'previous' | 'year' = 'previous';
  public by: 'county' | 'channel' | 'status' = 'county';

  public result: ReportResult | null = null;
  public districtResult: ReportResult | null = null;
  public countyResult: ReportResult | null = null;
  public comparison: CompareResult | null = null;
  public loading = false;
  public error = '';

  public definitions: ReportDefinition[] = [];
  public openDefinition: ReportDefinition | null = null;
  public definitionName = '';
  public message = '';
  public readonly canManage = (
    localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}permissions`) || ''
  ).includes(Permissions.ManageReports);

  public exportRun: ReportRun | null = null;
  public exportFormat: ExportFormat = 'xlsx';

  private subs: Subscription[] = [];
  private request?: Subscription;

  constructor(
    private reports: ReportsService,
    private state: ReportFilterState,
    private runner: ExportRunner,
    private translate: TranslateService,
  ) {}

  ngOnInit(): void {
    this.subs.push(this.state.values$.subscribe(() => this.run()));
    this.loadDefinitions();
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    this.request?.unsubscribe();
  }

  // Built once per result: a getter returning a new array on every change-detection
  // pass makes the charts and the map re-render without end.
  public chartData: Place[] = [];
  public countyData: Place[] = [];
  public districtData: Place[] = [];
  public compareChart: { name: string; series: Place[] }[] = [];

  private refreshViewData(): void {
    this.chartData = (this.result?.rows || []).map((r) => ({
      name: r.name || '—',
      value: r.reports,
    }));
    this.countyData = this.placeData(this.type === 'place' ? this.countyResult : null);
    this.districtData = this.placeData(this.type === 'place' ? this.districtResult : null);
    this.compareChart = (this.comparison?.rows || []).map((r) => ({
      name: r.name || '—',
      series: [
        { name: this.translate.instant('reporting.reports.current'), value: r.current },
        { name: this.translate.instant('reporting.reports.comparison'), value: r.comparison },
      ],
    }));
  }

  public readonly colorScheme: any = {
    name: 'reporting',
    selectable: true,
    group: 'ordinal',
    domain: ['#D6553A', '#F1A661', '#F9CE7B', '#E67E4D', '#FFEBBB'],
  };

  /** Run again after the report type or its options change. */
  run(): void {
    this.request?.unsubscribe();
    this.error = '';
    this.message = '';
    this.loading = true;
    const q = this.state.queryString();

    if (this.type === 'compare') {
      this.result = this.districtResult = this.countyResult = null;
      if (!q['from'] || !q['to']) {
        this.comparison = null;
        this.loading = false;
        this.error = 'reporting.reports.compare_needs_dates';
        return;
      }
      this.request = this.reports.compare({ ...q, basis: this.basis, by: this.by }).subscribe({
        next: (c) => this.done(() => (this.comparison = c)),
        error: (e) => this.failed(e),
      });
      return;
    }

    this.comparison = null;
    if (this.type === 'place') {
      this.request = forkJoin({
        county: this.reports.standard('place', { ...q, level: 'county' }),
        district: this.reports.standard('place', { ...q, level: 'district' }),
      }).subscribe({
        next: (r) =>
          this.done(() => {
            this.result = this.level === 'county' ? r.county : r.district;
            this.districtResult = r.district;
            this.countyResult = r.county;
          }),
        error: (e) => this.failed(e),
      });
      return;
    }
    this.districtResult = this.countyResult = null;
    this.request = this.reports.standard(this.type, q).subscribe({
      next: (r) => this.done(() => (this.result = r)),
      error: (e) => this.failed(e),
    });
  }

  setLevel(level: 'county' | 'district'): void {
    this.level = level;
    if (this.type === 'place') {
      this.result = level === 'county' ? this.countyResult : this.districtResult;
      this.refreshViewData();
    }
  }

  selectType(type: ReportType): void {
    this.type = type;
    this.openDefinition = null;
    this.run();
  }

  // ---- saved reports -------------------------------------------------

  loadDefinitions(): void {
    this.reports.listDefinitions().subscribe({
      next: (r) => (this.definitions = r.results),
      error: () => (this.message = 'reporting.reports.saved_load_failed'),
    });
  }

  definitionById(id: string | number): ReportDefinition {
    return this.definitions.find((d) => d.id === Number(id)) as ReportDefinition;
  }

  open(def: ReportDefinition): void {
    this.openDefinition = def;
    this.definitionName = def.name;
    this.type = def.type;
    const o = def.options || {};
    if (o['level'] === 'county' || o['level'] === 'district') this.level = o['level'];
    if (o['basis'] === 'previous' || o['basis'] === 'year') this.basis = o['basis'];
    if (['county', 'channel', 'status'].includes(o['by'])) this.by = o['by'];
    this.state.load(def.filters); // runs the report through the values$ subscription
  }

  save(asNew: boolean): void {
    const name = this.definitionName.trim();
    if (!name) {
      this.message = 'reporting.reports.name_needed';
      return;
    }
    const body = {
      name,
      type: this.type,
      filters: this.state.query() as Record<string, any>,
      options: { level: this.level, basis: this.basis, by: this.by },
    };
    const id = asNew ? undefined : this.openDefinition?.id;
    this.reports.saveDefinition(body, id).subscribe({
      next: (def) => {
        this.openDefinition = def;
        this.message = 'reporting.reports.saved';
        this.loadDefinitions();
      },
      error: (e) =>
        (this.message = e?.error?.errors?.[0]?.message || 'reporting.reports.save_failed'),
    });
  }

  remove(): void {
    if (!this.openDefinition) return;
    this.reports.deleteDefinition(this.openDefinition.id).subscribe({
      next: () => {
        this.openDefinition = null;
        this.definitionName = '';
        this.loadDefinitions();
      },
      error: () => (this.message = 'reporting.reports.delete_failed'),
    });
  }

  // ---- export --------------------------------------------------------

  /** Export the reports behind the figures on screen: same filters, every row. */
  export(): void {
    this.message = '';
    this.exportRun = null;
    this.runner.start(this.exportFormat, this.state.query()).subscribe({
      next: (run) => {
        this.exportRun = run;
        if (run.status === 'done') {
          this.runner
            .download(run)
            .subscribe({ error: () => (this.message = 'reporting.exports.download_failed') });
        }
      },
      error: (e) =>
        (this.message = e?.error?.errors?.[0]?.message || 'reporting.exports.start_failed'),
    });
  }

  exporting(): boolean {
    return !!this.exportRun && this.runner.inProgress(this.exportRun);
  }

  // ---- helpers -------------------------------------------------------

  trackName(_i: number, r: { name: string }): string {
    return r.name;
  }

  private placeData(result: ReportResult | null): Place[] {
    return (result?.rows || []).map((r) => ({ name: r.name, value: r.reports }));
  }

  private done(apply: () => void): void {
    apply();
    this.refreshViewData();
    this.loading = false;
  }

  private failed(e: any): void {
    this.loading = false;
    this.error = e?.error?.errors?.[0]?.message || 'reporting.reports.load_failed';
  }
}
