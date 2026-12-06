import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { TranslateModule } from '@ngx-translate/core';
import { ReportingRoutingModule } from './reporting-routing.module';
import { ReportingComponent } from './reporting.component';
import { HistoryTabComponent } from './history-tab/history-tab.component';
import { ExportsTabComponent } from './exports-tab/exports-tab.component';
import { RegionsComponent } from './regions/regions.component';

/**
 * Liberia PBO custom module — Reporting (status history, exports, regional
 * access). See ushahidi-client/LIBERIA_CUSTOM.md.
 */
@NgModule({
  declarations: [ReportingComponent, HistoryTabComponent, ExportsTabComponent, RegionsComponent],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ReportingRoutingModule,
    MatButtonModule,
    MatCheckboxModule,
    MatSelectModule,
    MatTabsModule,
    TranslateModule,
  ],
})
export class ReportingModule {}
