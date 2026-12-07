import { Component } from '@angular/core';
import { generalHelpers } from '@mzima-client/sdk';
import { Permissions, Roles } from '@enums';
import { ReportFilterState } from './filter-state.service';

@Component({
  selector: 'app-reporting',
  templateUrl: './reporting.component.html',
  styleUrls: ['./reporting.component.scss'],
  // one filter set for every tab of the page; discarded when the page is left
  providers: [ReportFilterState],
})
export class ReportingComponent {
  public isAdmin =
    localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}role`) === Roles.Admin;
  public canManageReports =
    this.isAdmin ||
    (
      localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}permissions`) || ''
    ).includes(Permissions.ManageReports);
}
