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

export interface ReportRun {
  id: number;
  type: string;
  format: 'csv' | 'xlsx';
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
  channel?: string[];
  include_archived?: boolean;
}

export interface RoleRegion {
  name: string;
  display_name: string;
  counties: string[];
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

  createExport(format: 'csv' | 'xlsx', filters: ExportFilters): Observable<ReportRun> {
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
