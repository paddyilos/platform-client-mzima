import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { Permissions } from '@enums';
import { generalHelpers } from '@mzima-client/sdk';

@Injectable({
  providedIn: 'root',
})
export class AccessAnalysisGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(): boolean | UrlTree {
    const permissions = localStorage.getItem(
      `${generalHelpers.CONST.LOCAL_STORAGE_PREFIX}permissions`,
    );
    // Redirect rather than return false: on a direct visit there is no earlier
    // page to stay on, so refusing alone leaves a blank screen.
    return !!permissions?.includes(Permissions.AccessAnalysis) || this.router.parseUrl('/map');
  }
}
