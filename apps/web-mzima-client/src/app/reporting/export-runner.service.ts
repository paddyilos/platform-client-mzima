import { Injectable } from '@angular/core';
import { ExportFilters, ExportFormat, ReportRun, ReportsService } from '@mzima-client/sdk';
import { Observable, interval, of } from 'rxjs';
import { catchError, filter, map, startWith, switchMap, takeWhile } from 'rxjs/operators';
import { saveBlob } from './download';

/** Start an export, follow it until it finishes and download it. Used by every report screen. */
@Injectable({ providedIn: 'root' })
export class ExportRunner {
  constructor(private reports: ReportsService) {}

  /** Emits the run each time its state changes, and completes when it is done or failed. */
  start(format: ExportFormat, filters: ExportFilters): Observable<ReportRun> {
    return this.reports.createExport(format, filters).pipe(switchMap((run) => this.follow(run)));
  }

  follow(first: ReportRun): Observable<ReportRun> {
    return interval(2000).pipe(
      switchMap(() => this.reports.getRun(first.id).pipe(catchError(() => of(null)))),
      filter((run): run is ReportRun => !!run),
      startWith(first),
      takeWhile((run) => this.inProgress(run), true),
    );
  }

  inProgress(run: ReportRun): boolean {
    return run.status === 'queued' || run.status === 'running';
  }

  download(run: ReportRun): Observable<void> {
    return this.reports
      .downloadRun(run.id)
      .pipe(map((blob) => saveBlob(blob, run.file_name || `reports-${run.id}.${run.format}`)));
  }
}
