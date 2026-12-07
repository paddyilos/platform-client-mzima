import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import {
  ReportsService,
  TrendDrivers,
  TrendPart,
  TrendResult,
  TrendRow,
  TrendWindow,
} from '@mzima-client/sdk';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, forkJoin } from 'rxjs';
import { saveBlob } from '../download';
import { ReportFilterState } from '../filter-state.service';

type Level = 'county' | 'district';
type SortKey = 'name' | 'county' | 'current' | 'previous' | 'change' | 'change_percent';
type Place = { name: string; value: number };

/**
 * Rising and falling counties and districts against the period before, and
 * what is behind a change. Uses the shared filters; their dates only apply to
 * the custom period.
 */
@Component({
  selector: 'app-reporting-trends-tab',
  templateUrl: './trends-tab.component.html',
  styleUrls: ['./trends-tab.component.scss'],
})
export class TrendsTabComponent implements OnInit, OnDestroy {
  @ViewChild('driversPanel') private driversPanel?: ElementRef<HTMLElement>;

  public readonly windows: TrendWindow[] = ['24h', '7d', '30d', 'custom'];
  public window: TrendWindow = '7d';
  public level: Level = 'county';
  public sortKey: SortKey = 'change';
  public ascending = false;

  public result: TrendResult | null = null;
  // Built once per response, not in getters, so the map is not redrawn on every check.
  public rows: TrendRow[] = [];
  public countyData: Place[] = [];
  public districtData: Place[] = [];

  public selected: TrendRow | null = null;
  public drivers: TrendDrivers | null = null;
  public driverTables: { key: string; rows: TrendPart[] }[] = [];

  public loading = false;
  public error = '';
  public message = '';

  private results: Partial<Record<Level, TrendResult>> = {};
  private sub?: Subscription;
  private request?: Subscription;
  private driversRequest?: Subscription;

  constructor(
    private reports: ReportsService,
    private state: ReportFilterState,
    private translate: TranslateService,
  ) {}

  ngOnInit(): void {
    this.sub = this.state.values$.subscribe(() => this.run());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.request?.unsubscribe();
    this.driversRequest?.unsubscribe();
  }

  run(): void {
    this.request?.unsubscribe();
    this.closeDrivers();
    this.error = '';
    this.message = '';
    const q = this.query();
    if (this.window === 'custom' && (!q['from'] || !q['to'])) {
      this.results = {};
      this.show();
      this.loading = false;
      this.error = 'reporting.trends.needs_dates';
      return;
    }
    this.loading = true;
    this.request = forkJoin({
      county: this.reports.trends({ ...q, level: 'county' }),
      district: this.reports.trends({ ...q, level: 'district' }),
    }).subscribe({
      next: (r) => {
        this.results = r;
        this.show();
        this.loading = false;
      },
      error: (e) => {
        this.results = {};
        this.show();
        this.loading = false;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.trends.load_failed';
      },
    });
  }

  setLevel(level: Level): void {
    this.level = level;
    if (level === 'county' && this.sortKey === 'county') this.sortKey = 'name';
    this.closeDrivers();
    this.show();
  }

  sortBy(key: SortKey): void {
    // text starts A to Z, numbers start from the largest
    this.ascending = this.sortKey === key ? !this.ascending : key === 'name' || key === 'county';
    this.sortKey = key;
    this.sort();
  }

  ariaSort(key: SortKey): string | null {
    return this.sortKey === key ? (this.ascending ? 'ascending' : 'descending') : null;
  }

  open(row: TrendRow): void {
    this.closeDrivers();
    this.selected = row;
    const place: Record<string, string> = { county: row.county };
    if (row.district) place['district'] = row.district;
    this.driversRequest = this.reports.trendDrivers({ ...this.query(), ...place }).subscribe({
      next: (d) => {
        this.drivers = d;
        this.driverTables = [
          { key: 'category', rows: this.categoryRows(d) },
          { key: 'incident_status', rows: d.incident_status },
          { key: 'channel', rows: d.channel },
        ];
        // the panel is below the table, so bring it into view once it has its tables
        setTimeout(() =>
          this.driversPanel?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        );
      },
      error: () => (this.message = 'reporting.trends.drivers_failed'),
    });
  }

  closeDrivers(): void {
    this.driversRequest?.unsubscribe();
    this.selected = null;
    this.drivers = null;
    this.driverTables = [];
  }

  csv(): void {
    this.reports.trendsCsv({ ...this.query(), level: this.level }).subscribe({
      next: (blob) => saveBlob(blob, `trends-by-${this.level}.csv`),
      error: () => (this.message = 'reporting.trends.download_failed'),
    });
  }

  signed(n: number): string {
    return n > 0 ? `+${n}` : `${n}`;
  }

  private query(): Record<string, string> {
    return { ...this.state.queryString(), window: this.window };
  }

  private show(): void {
    this.result = this.results[this.level] || null;
    const changes = (r?: TrendResult): Place[] =>
      (r?.rows || []).map((row) => ({ name: row.name, value: row.change }));
    this.countyData = changes(this.results.county);
    this.districtData = changes(this.results.district);
    this.sort();
  }

  private sort(): void {
    const key = this.sortKey;
    const direction = this.ascending ? 1 : -1;
    this.rows = [...(this.result?.rows || [])].sort((a, b) => {
      const x = a[key];
      const y = b[key];
      // rows without a percentage stay at the bottom either way
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      const order = typeof x === 'number' ? x - (y as number) : String(x).localeCompare(String(y));
      return order * direction || a.name.localeCompare(b.name);
    });
  }

  /** Categories plus the two lines that make them add up to the place's change. */
  private categoryRows(d: TrendDrivers): TrendPart[] {
    const t = (key: string): string => this.translate.instant(`reporting.trends.${key}`);
    const rows = [...d.category, { name: t('uncategorised'), ...d.uncategorised }];
    const extra = d.counted_more_than_once;
    if (extra.current || extra.previous) {
      rows.push({
        name: t('counted_twice'),
        current: -extra.current,
        previous: -extra.previous,
        change: -extra.change,
      });
    }
    return rows;
  }
}
