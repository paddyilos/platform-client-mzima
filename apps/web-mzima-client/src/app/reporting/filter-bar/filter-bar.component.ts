import { Component, OnDestroy, OnInit } from '@angular/core';
import { FilterOptions, ReportsService } from '@mzima-client/sdk';
import { Subscription } from 'rxjs';
import { ReportFilterState, ReportFilterValues, emptyFilters } from '../filter-state.service';

/**
 * Period, place, category, channel and survey filters. Edits are held locally
 * and pushed to the shared ReportFilterState when Apply is pressed, so a
 * report is not re-run on every click.
 */
@Component({
  selector: 'app-reporting-filter-bar',
  templateUrl: './filter-bar.component.html',
})
export class FilterBarComponent implements OnInit, OnDestroy {
  public draft: ReportFilterValues = emptyFilters();
  public options: FilterOptions | null = null;
  public error = '';
  private sub?: Subscription;

  constructor(private reports: ReportsService, private state: ReportFilterState) {}

  ngOnInit(): void {
    this.sub = this.state.values$.subscribe((v) => (this.draft = { ...v }));
    this.reports.filterOptions().subscribe({
      next: (o) => (this.options = o),
      error: () => (this.error = 'reporting.filters.load_failed'),
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  /** Districts of the chosen counties (all of them when no county is chosen). */
  get districts(): { county: string; name: string }[] {
    const all = this.options?.districts || [];
    return this.draft.county.length ? all.filter((d) => this.draft.county.includes(d.county)) : all;
  }

  apply(): void {
    // a district of a county that is no longer chosen would silently match nothing
    const valid = new Set(this.districts.map((d) => d.name));
    this.draft.district = this.draft.district.filter((d) => valid.has(d));
    this.state.set(this.draft);
  }

  reset(): void {
    this.state.reset();
  }
}
