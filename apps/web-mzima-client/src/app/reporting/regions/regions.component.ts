import { Component, OnInit } from '@angular/core';
import { ReportsService, RoleRegion } from '@mzima-client/sdk';

/**
 * Admin: which counties each role sees in reports and exports. A role with no
 * counties ticked sees every county; admin is not listed.
 */
@Component({
  selector: 'app-reporting-regions',
  templateUrl: './regions.component.html',
  styleUrls: ['./regions.component.scss'],
})
export class RegionsComponent implements OnInit {
  public roles: RoleRegion[] = [];
  public counties: string[] = [];
  public saving: string | null = null;
  public saved: string | null = null;
  public error = '';
  private original = new Map<string, string>();

  constructor(private reports: ReportsService) {}

  ngOnInit(): void {
    this.reports.getRoleRegions().subscribe({
      next: (r) => this.load(r),
      error: () => (this.error = 'reporting.regions.load_failed'),
    });
  }

  has(role: RoleRegion, county: string): boolean {
    return role.counties.includes(county);
  }

  toggle(role: RoleRegion, county: string, on: boolean): void {
    role.counties = on
      ? [...role.counties.filter((c) => c !== county), county].sort()
      : role.counties.filter((c) => c !== county);
    this.saved = null;
  }

  dirty(role: RoleRegion): boolean {
    return this.original.get(role.name) !== JSON.stringify(role.counties);
  }

  /** A role that looks regional but has no counties yet still sees everything. */
  unmappedRegional(role: RoleRegion): boolean {
    return /region/i.test(`${role.name} ${role.display_name}`) && !role.counties.length;
  }

  save(role: RoleRegion): void {
    this.saving = role.name;
    this.error = '';
    this.reports.saveRoleRegions(role.name, role.counties).subscribe({
      next: (r) => {
        this.saving = null;
        this.saved = role.name;
        this.load(r);
      },
      error: (e) => {
        this.saving = null;
        this.error = e?.error?.errors?.[0]?.message || 'reporting.regions.save_failed';
      },
    });
  }

  private load(r: { roles: RoleRegion[]; counties: string[] }): void {
    this.roles = r.roles.filter((role) => role.name !== 'admin');
    this.counties = r.counties;
    this.original = new Map(this.roles.map((role) => [role.name, JSON.stringify(role.counties)]));
  }
}
