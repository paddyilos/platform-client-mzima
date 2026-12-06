import { Injectable } from '@angular/core';
import { ExportFilters } from '@mzima-client/sdk';
import { BehaviorSubject } from 'rxjs';

/** The filters shared by every report and by export (same names as the API's ReportFilters). */
export interface ReportFilterValues {
  from: string;
  to: string;
  county: string[];
  district: string[];
  channel: string[];
  status: string[];
  incident_status: string[];
  form_id: string[];
  tag_id: string[];
  include_archived: boolean;
}

export const emptyFilters = (): ReportFilterValues => ({
  from: '',
  to: '',
  county: [],
  district: [],
  channel: [],
  status: [],
  incident_status: [],
  form_id: [],
  tag_id: [],
  include_archived: false,
});

const LIST_KEYS = [
  'county',
  'district',
  'channel',
  'status',
  'incident_status',
  'form_id',
  'tag_id',
] as const;

/**
 * One filter set drives every report tab and the exports. Provided by the
 * reporting page component, so it is shared inside the page and reset when
 * the page is left.
 */
@Injectable()
export class ReportFilterState {
  private readonly subject = new BehaviorSubject<ReportFilterValues>(emptyFilters());
  public readonly values$ = this.subject.asObservable();

  get values(): ReportFilterValues {
    return this.subject.value;
  }

  set(values: ReportFilterValues): void {
    this.subject.next({ ...values });
  }

  reset(): void {
    this.subject.next(emptyFilters());
  }

  /** Replace from a saved definition's `filters` (the API's ReportFilters::toArray()). */
  load(saved: Record<string, any> | null | undefined): void {
    const next = emptyFilters();
    const s = saved || {};
    // the API stores dates as unix seconds
    const day = (v: unknown): string =>
      typeof v === 'number'
        ? new Date(v * 1000).toISOString().slice(0, 10)
        : typeof v === 'string'
        ? v
        : '';
    next.from = day(s['from']);
    next.to = day(s['to']);
    LIST_KEYS.forEach((k) => {
      if (Array.isArray(s[k])) next[k] = s[k].map(String);
    });
    next.include_archived = !!s['include_archived'];
    this.subject.next(next);
  }

  /** Query parameters for the report and export endpoints; empty filters are left out. */
  query(values: ReportFilterValues = this.values): ExportFilters & Record<string, any> {
    const q: Record<string, any> = {};
    if (values.from) q['from'] = values.from;
    if (values.to) q['to'] = values.to;
    LIST_KEYS.forEach((k) => {
      if (values[k].length) q[k] = values[k];
    });
    if (values.include_archived) q['include_archived'] = true;
    return q;
  }

  /** The same, with lists joined by commas, for GET query strings. */
  queryString(values: ReportFilterValues = this.values): Record<string, string> {
    const out: Record<string, string> = {};
    const q = this.query(values);
    Object.keys(q).forEach((k) => (out[k] = Array.isArray(q[k]) ? q[k].join(',') : String(q[k])));
    return out;
  }
}
