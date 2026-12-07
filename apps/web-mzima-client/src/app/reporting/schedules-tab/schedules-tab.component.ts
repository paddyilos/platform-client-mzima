import { Component, OnInit } from '@angular/core';
import {
  ReportBranding,
  ReportDefinition,
  ReportSchedule,
  ReportsService,
  ScheduleSend,
} from '@mzima-client/sdk';

/** The schedule form: recipients and filters are edited as text and a saved report. */
interface ScheduleDraft extends ReportSchedule {
  recipientText: string;
  /** a saved report id, '' for all reports, or 'keep' for the filters already stored */
  source: number | '' | 'keep';
}

/**
 * Reports emailed weekly or monthly, their send history, and how PDF reports
 * look. Shown to users with Manage reports.
 */
@Component({
  selector: 'app-reporting-schedules-tab',
  templateUrl: './schedules-tab.component.html',
})
export class SchedulesTabComponent implements OnInit {
  public readonly hours = Array.from({ length: 24 }, (_, h) => h);

  public schedules: ReportSchedule[] = [];
  public definitions: ReportDefinition[] = [];
  public draft: ScheduleDraft | null = null;
  public historyFor: number | null = null;
  public sends: ScheduleSend[] = [];

  public branding: ReportBranding | null = null;

  public message = '';
  public error = '';

  constructor(private reports: ReportsService) {}

  ngOnInit(): void {
    this.load();
    this.reports.listDefinitions().subscribe({
      next: (r) => (this.definitions = r.results),
      error: (e) => this.failed(e),
    });
    this.reports.branding().subscribe({
      next: (b) => (this.branding = b),
      error: (e) => this.failed(e),
    });
  }

  load(): void {
    this.reports.schedules().subscribe({
      next: (r) => (this.schedules = r.results),
      error: (e) => this.failed(e),
    });
  }

  edit(schedule?: ReportSchedule): void {
    this.clear();
    const base: ReportSchedule = schedule || {
      name: '',
      frequency: 'weekly',
      hour: 6,
      format: 'pdf',
      filters: {},
      recipients: [],
      active: true,
    };
    this.draft = {
      ...base,
      recipientText: base.recipients.join('\n'),
      source: schedule ? 'keep' : '',
    };
  }

  save(): void {
    if (!this.draft) return;
    this.clear();
    const { recipientText, source, ...schedule } = this.draft;
    schedule.recipients = recipientText.split(/[\s,;]+/).filter((a) => !!a);
    if (source !== 'keep') {
      schedule.filters = this.definitions.find((d) => d.id === source)?.filters || {};
    }
    this.reports.saveSchedule(schedule).subscribe({
      next: () => {
        this.draft = null;
        this.message = 'reporting.schedules.saved';
        this.load();
      },
      error: (e) => this.failed(e),
    });
  }

  toggle(schedule: ReportSchedule): void {
    this.clear();
    this.reports.saveSchedule({ ...schedule, active: !schedule.active }).subscribe({
      next: () => this.load(),
      error: (e) => this.failed(e),
    });
  }

  runNow(schedule: ReportSchedule): void {
    this.clear();
    this.reports.runSchedule(schedule.id as number).subscribe({
      next: () => {
        this.message = 'reporting.schedules.started';
        this.history(schedule.id as number);
      },
      error: (e) => this.failed(e),
    });
  }

  history(id: number): void {
    this.historyFor = id;
    this.reports.scheduleSends(id).subscribe({
      next: (r) => (this.sends = r.results),
      error: (e) => this.failed(e),
    });
  }

  remove(schedule: ReportSchedule): void {
    this.clear();
    this.reports.deleteSchedule(schedule.id as number).subscribe({
      next: () => {
        this.historyFor = null;
        this.draft = null;
        this.load();
      },
      error: (e) => this.failed(e),
    });
  }

  saveBranding(): void {
    if (!this.branding) return;
    this.clear();
    const { organisation, title, colour, footer } = this.branding;
    this.reports.saveBranding({ organisation, title, colour, footer }).subscribe({
      next: (b) => {
        this.branding = b;
        this.message = 'reporting.schedules.saved';
      },
      error: (e) => this.failed(e),
    });
  }

  uploadLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.clear();
    this.reports.uploadLogo(file).subscribe({
      // keep what is typed in the form; only the logo changed
      next: (b) => this.branding && (this.branding.logo = b.logo),
      error: (e) => this.failed(e),
    });
    input.value = '';
  }

  removeLogo(): void {
    this.clear();
    this.reports.removeLogo().subscribe({
      next: (b) => this.branding && (this.branding.logo = b.logo),
      error: (e) => this.failed(e),
    });
  }

  private clear(): void {
    this.message = '';
    this.error = '';
  }

  private failed(e: any): void {
    const first: any = Object.values(e?.error?.errors || {})[0];
    this.error =
      first?.message || (Array.isArray(first) ? first[0] : '') || 'reporting.schedules.failed';
  }
}
