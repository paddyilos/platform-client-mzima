import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { EnvLoader } from '../loader';
import { ResourceService } from './resource.service';
import { apiHelpers } from '../helpers';

export interface StatusHistoryRow {
  id: number;
  post_id: number;
  field: 'status' | 'incident_status';
  from: string | null;
  to: string | null;
  user_id: number | null;
  /** Display name; null for creation entries and unknown users. */
  user_name: string | null;
  changed_at: string;
  origin: 'live' | 'baseline' | 'mapping' | 'recovered';
}

export interface StatusHistoryQuery {
  post_id?: number | string;
  field?: string;
  origin?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export interface ReportRun {
  id: number;
  type: string;
  format: ExportFormat;
  status: 'queued' | 'running' | 'done' | 'failed';
  row_count: number | null;
  error: string | null;
  file_name: string | null;
  created_at: string | null;
  finished_at: string | null;
}

export interface ExportFilters {
  from?: string;
  to?: string;
  county?: string[];
  district?: string[];
  channel?: string[];
  status?: string[];
  incident_status?: string[];
  form_id?: (string | number)[];
  tag_id?: (string | number)[];
  include_archived?: boolean;
}

export type ReportType = 'place' | 'category' | 'channel' | 'status' | 'compare';

export interface FilterOptions {
  surveys: { id: number; name: string }[];
  categories: { id: number; name: string; parent_id: number | null }[];
  counties: string[];
  districts: { county: string; name: string }[];
  channels: string[];
  statuses: string[];
  incident_statuses: string[];
}

export interface ReportRow {
  name: string;
  reports: number;
  county?: string;
  tag_id?: number;
  parent_id?: number | null;
}

/** Common to every standard report response. */
export interface ReportResult {
  total: number;
  as_of: number | null;
  rows: ReportRow[];
  unplaced?: number;
  uncategorised?: number;
  counts_reports_once_per_category?: boolean;
  incident_rows?: ReportRow[];
}

export interface CompareRow {
  name: string;
  current: number;
  comparison: number;
  change: number;
  change_percent: number | null;
}

export interface CompareResult {
  basis: 'previous' | 'year';
  as_of: number | null;
  current: { from: number; to: number; reports: number };
  comparison: { from: number; to: number; reports: number };
  change: number;
  change_percent: number | null;
  by?: string;
  rows?: CompareRow[];
}

export interface ReportDefinition {
  id: number;
  name: string;
  type: ReportType;
  filters: Record<string, any>;
  options: Record<string, any>;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface RoleRegion {
  name: string;
  display_name: string;
  counties: string[];
}

export interface ResponseFigures {
  reports: number;
  verified: number;
  median_verify_hours: number | null;
  verify_within_target_percent: number | null;
  responded: number;
  median_respond_hours: number | null;
  respond_within_target_percent: number | null;
  awaiting_verification: number;
  awaiting_verification_overdue: number;
  awaiting_response: number;
  awaiting_response_overdue: number;
}

export type AgeBands = Record<'lt_1d' | 'd1_3' | 'd3_7' | 'd7_30' | 'gt_30d', number>;

export interface ResponseResult {
  by: 'county' | 'district' | 'none';
  as_of: number | null;
  targets: { verify_hours: number; respond_hours: number };
  overall: ResponseFigures;
  rows: (ResponseFigures & { name: string })[];
  backlog: { awaiting_verification: AgeBands; awaiting_response: AgeBands };
}

export type TrendWindow = '24h' | '7d' | '30d' | 'custom';

export interface TrendFigures {
  current: number;
  previous: number;
  change: number;
  change_percent: number | null;
  direction: 'up' | 'down' | 'same';
  low_base: boolean;
}

export interface TrendRow extends TrendFigures {
  name: string;
  county: string;
  district: string | null;
}

export interface TrendPeriods {
  window: TrendWindow;
  current_period: { from: number; to: number };
  previous_period: { from: number; to: number };
  min_base: number;
  as_of: number | null;
}

export interface TrendResult extends TrendPeriods {
  level: 'county' | 'district';
  rows: TrendRow[];
  unplaced: TrendFigures;
  total: TrendFigures;
}

export interface TrendPart {
  name: string;
  current: number;
  previous: number;
  change: number;
}

export interface TrendDrivers extends TrendPeriods {
  total: TrendFigures;
  category: TrendPart[];
  uncategorised: Omit<TrendPart, 'name'>;
  counted_more_than_once: Omit<TrendPart, 'name'>;
  incident_status: TrendPart[];
  channel: TrendPart[];
}

export interface AlertRule {
  id?: number;
  name: string;
  county: string;
  district: string;
  tag_id: number | null;
  window_days: number;
  multiplier: number;
  baseline_days: number;
  min_count: number;
  cooldown_days: number;
  send_email: boolean;
  send_sms: boolean;
  all_recipients: boolean;
  active: boolean;
  recipient_ids: number[];
}

export interface AlertRecipient {
  id?: number;
  name: string;
  email: string | null;
  phone: string | null;
  active: boolean;
}

export interface AlertDelivery {
  recipient: string;
  channel: 'email' | 'sms';
  address: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  attempts: number;
  error: string | null;
}

export interface AlertEvent {
  id: number;
  rule_name: string;
  county: string;
  district: string;
  category: string | null;
  window_days: number;
  report_count: number;
  expected: number;
  started_at: number;
  ended_at: number | null;
  sent: number;
  failed: number;
  pending: number;
  /** Only for users who manage alert rules. */
  deliveries?: AlertDelivery[];
}

export interface AlertTestResult {
  channel: 'email' | 'sms';
  status: 'sent' | 'failed';
  error: string | null;
}

export interface ReportBranding {
  organisation: string;
  title: string;
  colour: string;
  footer: string;
  /** data: URI, or null when no logo is set */
  logo: string | null;
}

export interface ReportSchedule {
  id?: number;
  name: string;
  frequency: 'weekly' | 'monthly';
  hour: number;
  format: ExportFormat;
  filters: Record<string, any>;
  recipients: string[];
  active: boolean;
}

export interface ScheduleSend {
  id: number;
  manual: boolean;
  period_from: number;
  period_to: number;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  error: string | null;
  created_at: number;
  recipients: { address: string; status: 'sent' | 'failed'; error: string | null }[];
}

/**
 * Liberia PBO Reporting module API (`/api/v5/reports/*`). Server side:
 * ushahidi-api `src/Ushahidi/Addons/Reporting`.
 */
@Injectable({
  providedIn: 'root',
})
export class ReportsService extends ResourceService<any> {
  constructor(
    protected override httpClient: HttpClient,
    protected override currentLoader: EnvLoader,
  ) {
    super(httpClient, currentLoader);
  }

  getApiVersions(): string {
    return apiHelpers.API_V_5;
  }

  getResourceUrl(): string {
    return 'reports';
  }

  statusHistory(query: StatusHistoryQuery): Observable<{
    results: StatusHistoryRow[];
    meta: { total: number; limit: number; offset: number };
  }> {
    return super.get('status-history', this.clean(query));
  }

  /** CSV of the same query, fetched with the login (a plain link would not carry the token). */
  statusHistoryCsv(query: StatusHistoryQuery): Observable<Blob> {
    const params = new HttpParams({ fromObject: { ...this.clean(query), format: 'csv' } });
    return this.httpClient.get(`${this.apiUrl}/status-history`, { params, responseType: 'blob' });
  }

  createExport(format: ExportFormat, filters: ExportFilters): Observable<ReportRun> {
    return super.post({ format, filters } as any, 'exports');
  }

  listRuns(): Observable<{ results: ReportRun[] }> {
    return super.get('runs');
  }

  getRun(id: number): Observable<ReportRun> {
    return super.get(`runs/${id}`);
  }

  downloadRun(id: number): Observable<Blob> {
    return this.httpClient.get(`${this.apiUrl}/runs/${id}/download`, { responseType: 'blob' });
  }

  getRoleRegions(): Observable<{ roles: RoleRegion[]; counties: string[] }> {
    return super.get('role-regions');
  }

  saveRoleRegions(
    role: string,
    counties: string[],
  ): Observable<{ roles: RoleRegion[]; counties: string[] }> {
    return this.httpClient.put<{ roles: RoleRegion[]; counties: string[] }>(
      `${this.apiUrl}/role-regions`,
      { role, counties },
      this.options,
    );
  }

  filterOptions(): Observable<FilterOptions> {
    return super.get('filter-options');
  }

  /** One of the standard reports; `query` is the filter query string values plus level/basis/by. */
  standard(
    type: Exclude<ReportType, 'compare'>,
    query: Record<string, any>,
  ): Observable<ReportResult> {
    return super.get(`standard/${type}`, this.clean(query));
  }

  compare(query: Record<string, any>): Observable<CompareResult> {
    return super.get('standard/compare', this.clean(query));
  }

  listDefinitions(): Observable<{ results: ReportDefinition[] }> {
    return super.get('definitions');
  }

  saveDefinition(
    body: Pick<ReportDefinition, 'name' | 'type' | 'filters' | 'options'>,
    id?: number,
  ): Observable<ReportDefinition> {
    return id
      ? this.httpClient.put<ReportDefinition>(
          `${this.apiUrl}/definitions/${id}`,
          body,
          this.options,
        )
      : this.httpClient.post<ReportDefinition>(`${this.apiUrl}/definitions`, body, this.options);
  }

  deleteDefinition(id: number): Observable<unknown> {
    return this.httpClient.delete(`${this.apiUrl}/definitions/${id}`, this.options);
  }

  response(query: Record<string, any>): Observable<ResponseResult> {
    return super.get('response', this.clean(query));
  }

  responseCsv(query: Record<string, any>): Observable<Blob> {
    const params = new HttpParams({ fromObject: { ...this.clean(query), format: 'csv' } });
    return this.httpClient.get(`${this.apiUrl}/response`, { params, responseType: 'blob' });
  }

  saveResponseTargets(verify_hours: number, respond_hours: number): Observable<unknown> {
    return this.httpClient.put(
      `${this.apiUrl}/response-targets`,
      { verify_hours, respond_hours },
      this.options,
    );
  }

  trends(query: Record<string, any>): Observable<TrendResult> {
    return super.get('trends', this.clean(query));
  }

  trendsCsv(query: Record<string, any>): Observable<Blob> {
    const params = new HttpParams({ fromObject: { ...this.clean(query), format: 'csv' } });
    return this.httpClient.get(`${this.apiUrl}/trends`, { params, responseType: 'blob' });
  }

  /** What is behind the change in one county (and district, if given). */
  trendDrivers(query: Record<string, any>): Observable<TrendDrivers> {
    return super.get('trends/drivers', this.clean(query));
  }

  alertEvents(query: Record<string, any>): Observable<{ total: number; results: AlertEvent[] }> {
    return super.get('alerts/events', this.clean(query));
  }

  alertRules(): Observable<{ results: AlertRule[] }> {
    return super.get('alerts/rules');
  }

  alertRecipients(): Observable<{ results: AlertRecipient[] }> {
    return super.get('alerts/recipients');
  }

  saveAlertRule(rule: AlertRule): Observable<AlertRule> {
    return this.saveAlert<AlertRule>('rules', rule);
  }

  saveAlertRecipient(recipient: AlertRecipient): Observable<AlertRecipient> {
    return this.saveAlert<AlertRecipient>('recipients', recipient);
  }

  deleteAlert(kind: 'rules' | 'recipients', id: number): Observable<unknown> {
    return this.httpClient.delete(`${this.apiUrl}/alerts/${kind}/${id}`, this.options);
  }

  testAlertRecipient(id: number): Observable<{ results: AlertTestResult[] }> {
    return this.httpClient.post<{ results: AlertTestResult[] }>(
      `${this.apiUrl}/alerts/recipients/${id}/test`,
      {},
      this.options,
    );
  }

  private saveAlert<T extends { id?: number }>(kind: string, body: T): Observable<T> {
    const url = `${this.apiUrl}/alerts/${kind}`;
    return body.id
      ? this.httpClient.put<T>(`${url}/${body.id}`, body, this.options)
      : this.httpClient.post<T>(url, body, this.options);
  }

  branding(): Observable<ReportBranding> {
    return super.get('branding');
  }

  saveBranding(values: Omit<ReportBranding, 'logo'>): Observable<ReportBranding> {
    return this.httpClient.put<ReportBranding>(`${this.apiUrl}/branding`, values, this.options);
  }

  uploadLogo(file: File): Observable<ReportBranding> {
    const body = new FormData();
    body.append('logo', file);
    // no JSON options: the browser sets the multipart content type
    return this.httpClient.post<ReportBranding>(`${this.apiUrl}/branding/logo`, body);
  }

  removeLogo(): Observable<ReportBranding> {
    return this.httpClient.delete<ReportBranding>(`${this.apiUrl}/branding/logo`, this.options);
  }

  schedules(): Observable<{ results: ReportSchedule[] }> {
    return super.get('schedules');
  }

  saveSchedule(schedule: ReportSchedule): Observable<ReportSchedule> {
    const url = `${this.apiUrl}/schedules`;
    return schedule.id
      ? this.httpClient.put<ReportSchedule>(`${url}/${schedule.id}`, schedule, this.options)
      : this.httpClient.post<ReportSchedule>(url, schedule, this.options);
  }

  deleteSchedule(id: number): Observable<unknown> {
    return this.httpClient.delete(`${this.apiUrl}/schedules/${id}`, this.options);
  }

  runSchedule(id: number): Observable<unknown> {
    return this.httpClient.post(`${this.apiUrl}/schedules/${id}/run`, {}, this.options);
  }

  scheduleSends(id: number): Observable<{ results: ScheduleSend[] }> {
    return super.get(`schedules/${id}/sends`);
  }

  private clean(query: Record<string, any>): Record<string, string> {
    const out: Record<string, string> = {};
    Object.keys(query || {}).forEach((key) => {
      const value = query[key];
      if (value !== undefined && value !== null && value !== '') {
        out[key] = String(value);
      }
    });
    return out;
  }
}
