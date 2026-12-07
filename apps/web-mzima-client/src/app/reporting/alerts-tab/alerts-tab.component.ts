import { Component, OnInit } from '@angular/core';
import {
  AlertEvent,
  AlertRecipient,
  AlertRule,
  FilterOptions,
  ReportsService,
  generalHelpers,
} from '@mzima-client/sdk';
import { Permissions, Roles } from '@enums';

const newRule = (): AlertRule => ({
  name: '',
  county: '',
  district: '',
  tag_id: null,
  window_days: 7,
  multiplier: 2,
  baseline_days: 56,
  min_count: 5,
  cooldown_days: 7,
  send_email: true,
  send_sms: true,
  all_recipients: true,
  active: true,
  recipient_ids: [],
});

const newRecipient = (): AlertRecipient => ({ name: '', email: '', phone: '', active: true });

const stored = (key: string): string =>
  localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}${key}`) || '';

/**
 * Early warning: past alerts and their delivery, and (with Manage alert
 * rules) what counts as a spike and who is told.
 */
@Component({
  selector: 'app-reporting-alerts-tab',
  templateUrl: './alerts-tab.component.html',
})
export class AlertsTabComponent implements OnInit {
  public canManage =
    stored('role') === Roles.Admin || stored('permissions').includes(Permissions.ManageAlertRules);

  public readonly numberFields = [
    { key: 'window_days', min: 1 },
    { key: 'min_count', min: 1 },
    { key: 'multiplier', min: 1 },
    { key: 'baseline_days', min: 7 },
    { key: 'cooldown_days', min: 0 },
  ] as const;
  public readonly flags = ['send_email', 'send_sms', 'active', 'all_recipients'] as const;

  public events: AlertEvent[] = [];
  public total = 0;
  public offset = 0;
  public readonly pageSize = 25;
  public openEvent: number | null = null;

  public rules: AlertRule[] = [];
  public recipients: AlertRecipient[] = [];
  public options: FilterOptions | null = null;
  public rule: AlertRule | null = null;
  public recipient: AlertRecipient | null = null;

  public message = '';
  public error = '';
  public testing: number | null = null;
  public testResults: { id: number; text: string; failed: boolean }[] = [];

  constructor(private reports: ReportsService) {}

  ngOnInit(): void {
    this.loadEvents();
    if (this.canManage) {
      this.loadRules();
      this.loadRecipients();
      this.reports.filterOptions().subscribe({
        next: (o) => (this.options = o),
        error: (e) => this.failed(e),
      });
    }
  }

  loadEvents(offset = 0): void {
    this.offset = offset;
    this.reports.alertEvents({ offset, limit: this.pageSize }).subscribe({
      next: (r) => {
        this.events = r.results;
        this.total = r.total;
      },
      error: (e) => this.failed(e),
    });
  }

  loadRules(): void {
    this.reports.alertRules().subscribe({
      next: (r) => (this.rules = r.results),
      // county-limited managers may see alerts but not change the shared settings
      error: () => (this.canManage = false),
    });
  }

  loadRecipients(): void {
    this.reports.alertRecipients().subscribe({
      next: (r) => (this.recipients = r.results),
      error: () => (this.canManage = false),
    });
  }

  get districts(): { county: string; name: string }[] {
    return (this.options?.districts || []).filter((d) => d.county === this.rule?.county);
  }

  editRule(rule?: AlertRule): void {
    this.clear();
    this.rule = rule ? { ...rule, recipient_ids: [...rule.recipient_ids] } : newRule();
  }

  saveRule(): void {
    if (!this.rule) return;
    this.clear();
    this.reports.saveAlertRule(this.rule).subscribe({
      next: () => {
        this.rule = null;
        this.message = 'reporting.alerts.saved';
        this.loadRules();
      },
      error: (e) => this.failed(e),
    });
  }

  editRecipient(recipient?: AlertRecipient): void {
    this.clear();
    this.recipient = recipient ? { ...recipient } : newRecipient();
  }

  saveRecipient(): void {
    if (!this.recipient) return;
    this.clear();
    this.reports.saveAlertRecipient(this.recipient).subscribe({
      next: () => {
        this.recipient = null;
        this.message = 'reporting.alerts.saved';
        this.loadRecipients();
      },
      error: (e) => this.failed(e),
    });
  }

  remove(kind: 'rules' | 'recipients', id: number | undefined): void {
    if (!id) return;
    this.clear();
    this.reports.deleteAlert(kind, id).subscribe({
      next: () => {
        this.rule = null;
        this.recipient = null;
        this.loadRules();
        this.loadRecipients();
      },
      error: (e) => this.failed(e),
    });
  }

  test(id: number | undefined): void {
    if (!id) return;
    this.testing = id;
    this.testResults = this.testResults.filter((r) => r.id !== id);
    this.reports.testAlertRecipient(id).subscribe({
      next: (r) => {
        this.testing = null;
        this.testResults.push(
          ...r.results.map((x) => ({
            id,
            failed: x.status === 'failed',
            text: `${x.channel}: ${x.status}${x.error ? ` (${x.error})` : ''}`,
          })),
        );
      },
      error: (e) => {
        this.testing = null;
        this.failed(e);
      },
    });
  }

  resultsFor(id: number | undefined): { text: string; failed: boolean }[] {
    return this.testResults.filter((r) => r.id === id);
  }

  private clear(): void {
    this.message = '';
    this.error = '';
  }

  private failed(e: any): void {
    // validation errors name the field; show the first one
    const first: any = Object.values(e?.error?.errors || {})[0];
    this.error =
      first?.message || (Array.isArray(first) ? first[0] : '') || 'reporting.alerts.failed';
  }
}
