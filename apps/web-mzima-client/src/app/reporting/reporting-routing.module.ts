import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminGuard } from '@guards';
import { ReportingComponent } from './reporting.component';
import { RegionsComponent } from './regions/regions.component';

const routes: Routes = [
  { path: '', component: ReportingComponent },
  // Which counties each role sees in reports. Admin only (the API enforces it too).
  { path: 'regions', component: RegionsComponent, canActivate: [AdminGuard] },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportingRoutingModule {}
