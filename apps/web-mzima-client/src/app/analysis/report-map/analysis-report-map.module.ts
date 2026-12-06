import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { LeafletModule } from '@asymmetrik/ngx-leaflet';
import { TranslateModule } from '@ngx-translate/core';
import { AnalysisReportMapComponent } from './analysis-report-map.component';

/**
 * Declares the choropleth once so both the Analysis page and the Reporting
 * page can use it (a component can only be declared in one module).
 */
@NgModule({
  declarations: [AnalysisReportMapComponent],
  imports: [CommonModule, MatButtonModule, LeafletModule, TranslateModule],
  exports: [AnalysisReportMapComponent],
})
export class AnalysisReportMapModule {}
