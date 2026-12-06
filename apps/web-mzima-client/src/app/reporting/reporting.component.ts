import { Component } from '@angular/core';
import { generalHelpers } from '@mzima-client/sdk';
import { Roles } from '@enums';

@Component({
  selector: 'app-reporting',
  templateUrl: './reporting.component.html',
  styleUrls: ['./reporting.component.scss'],
})
export class ReportingComponent {
  public isAdmin =
    localStorage.getItem(`${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}role`) === Roles.Admin;
}
