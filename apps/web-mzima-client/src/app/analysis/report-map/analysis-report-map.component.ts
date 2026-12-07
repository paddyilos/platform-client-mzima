import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { GeoJSON, geoJSON, Map as LeafletMap, MapOptions, tileLayer } from 'leaflet';
import * as shp from 'shpjs';

// Both county and district boundaries live in the same County2 shapefile —
// each polygon is a district, carrying its parent county name as a property
// (see ushahidi-api's GeoLookupHelper.php, which reads the same file).
const BOUNDARY_SHAPEFILE_NAME = 'County2';

const LIBERIA_BOUNDARIES_URI = 'assets/shapefiles/liberia/administrative-levels.zip';
// Same sequential palette used elsewhere in the Analysis feature, low to high count.
const CHOROPLETH_SCALE = ['#FFEBBB', '#F9CE7B', '#F1A661', '#E67E4D', '#D6553A'];

// For showing change: rises in red, falls in green, darker for bigger moves.
const RISE_SCALE = ['#F6C6BC', '#E88A76', '#C93F27'];
const FALL_SCALE = ['#C8E6C9', '#81C784', '#2E7D32'];

type Dimension = 'county' | 'district';

/**
 * Small, standalone Leaflet choropleth for the Analysis Report Builder's
 * "Show map" toggle — replaces the old UNICC fork's Flexmonster-toolbar map
 * view (post-filters.component.ts's onShowMap()). Reuses the same Liberia
 * shapefile asset and shpjs parsing approach as the main map.component.ts's
 * addBoundaryLayers(), but is purely presentational (driven by @Input(),
 * no dependency on MainViewComponent/global filter state) — takes
 * pre-aggregated county/district counts (computed client-side from the
 * same pivot data fetch, see computeLocationBreakdown() in the report
 * builder) rather than any pivot-internal state, so it works regardless of
 * what dimensions the user has currently dragged into a pivot. See
 * ushahidi-client/LIBERIA_CUSTOM.md.
 */
@Component({
  selector: 'app-analysis-report-map',
  templateUrl: './analysis-report-map.component.html',
  styleUrls: ['./analysis-report-map.component.scss'],
})
export class AnalysisReportMapComponent implements OnChanges, OnDestroy {
  @Input() countyData: { name: string; value: number }[] = [];
  @Input() districtData: { name: string; value: number }[] = [];
  /** Values are changes (can be negative), coloured by direction. Used by Reporting trends. */
  @Input() diverging = false;

  public activeDimension: Dimension = 'county';

  public leafletOptions: MapOptions = {
    minZoom: 1,
    maxZoom: 18,
    scrollWheelZoom: true,
    layers: [tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png')],
    // Liberia default view, matching docs/MIGRATION_PLAN.md Phase 4 config.
    center: [6.75, -9.78],
    zoom: 8,
  };

  private map?: LeafletMap;
  private boundaryLayer?: GeoJSON;
  private resizeObserver?: ResizeObserver;

  ngOnChanges(): void {
    if (this.map) {
      this.renderChoropleth();
    }
  }

  public onMapReady(map: LeafletMap): void {
    this.map = map;
    // Leaflet measures its box once. Inside a tab that can happen before the
    // box has its full size, leaving tiles in one corner, so measure again
    // whenever the size changes (this also covers window resizes).
    const container = map.getContainer();
    this.resizeObserver = new ResizeObserver(() => {
      if (container.clientWidth && container.clientHeight) {
        map.invalidateSize();
      }
    });
    this.resizeObserver.observe(container);
    this.renderChoropleth();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  public setDimension(dimension: Dimension): void {
    this.activeDimension = dimension;
    this.renderChoropleth();
  }

  private renderChoropleth(): void {
    if (!this.map) {
      return;
    }
    const data = this.activeDimension === 'county' ? this.countyData : this.districtData;
    const nameProperty = this.activeDimension === 'county' ? 'FIRST_CCNA' : 'DNAME';
    const counts = new Map<string, number>(
      data.map((row): [string, number] => [row.name.trim().toLowerCase(), row.value]),
    );
    const maxCount = Math.max(1, ...data.map((row) => Math.abs(row.value)));

    shp(LIBERIA_BOUNDARIES_URI).then((shapeData: any) => {
      const collections = Array.isArray(shapeData) ? shapeData : [shapeData];
      const collection = collections.find((c: any) => c.fileName === BOUNDARY_SHAPEFILE_NAME);
      if (!collection) {
        return;
      }

      if (this.boundaryLayer) {
        this.map!.removeLayer(this.boundaryLayer);
      }

      this.boundaryLayer = geoJSON(collection, {
        style: (feature) => {
          const name = (feature?.properties?.[nameProperty] ?? '').trim().toLowerCase();
          const value = counts.get(name) ?? 0;
          return {
            color: '#666',
            weight: 1,
            fillColor: this.colorForValue(value, maxCount),
            fillOpacity: 0.75,
          };
        },
        onEachFeature: (feature, layer) => {
          const name = feature?.properties?.[nameProperty] ?? '';
          const value = counts.get(name.trim().toLowerCase()) ?? 0;
          layer.bindTooltip(`${name}: ${this.diverging && value > 0 ? '+' : ''}${value}`);
        },
      }).addTo(this.map!);
    });
  }

  private colorForValue(value: number, maxCount: number): string {
    if (value === 0) {
      return '#f2f2f2';
    }
    if (this.diverging) {
      const scale = value > 0 ? RISE_SCALE : FALL_SCALE;
      const step = Math.ceil((Math.abs(value) / maxCount) * scale.length) - 1;
      return scale[Math.min(scale.length - 1, step)];
    }
    const bucket = Math.min(
      CHOROPLETH_SCALE.length - 1,
      Math.floor((value / maxCount) * CHOROPLETH_SCALE.length),
    );
    return CHOROPLETH_SCALE[bucket];
  }
}
