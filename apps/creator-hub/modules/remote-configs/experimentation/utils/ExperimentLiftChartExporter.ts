import type { CSVData } from '@rbx/core';
import { compileCSV } from '@rbx/core';
import GenericCsvExporter, {
  escapeFileName,
} from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import type { LiftSignificance, VariantLiftSeries } from './liftTimeSeries';
import { getLiftSignificance } from './liftTimeSeries';

export type ExperimentLiftChartExportLabels = {
  variant: string;
  date: string;
  lift: string;
  ciLower: string;
  ciUpper: string;
  significance: string;
  significanceValues: Record<LiftSignificance, string>;
};

/** Exports a lift chart as one row per treatment and day, with its bounds and significance. */
class ExperimentLiftChartExporter extends GenericCsvExporter {
  constructor(
    private readonly metricLabel: string,
    private readonly series: readonly VariantLiftSeries[],
    private readonly labels: ExperimentLiftChartExportLabels,
  ) {
    super();
  }

  get hasEmptyData(): boolean {
    return !this.series.some(({ points }) => points.length > 0);
  }

  protected generateCSV(): CSVData {
    const { variant, date, lift, ciLower, ciUpper, significance, significanceValues } = this.labels;
    const lines: string[][] = [[variant, date, lift, ciLower, ciUpper, significance]];
    for (const { variantLabel, points } of this.series) {
      for (const point of points) {
        lines.push([
          variantLabel,
          new Date(point.time).toISOString(),
          `${point.lift}`,
          point.ciLower === null ? '' : `${point.ciLower}`,
          point.ciUpper === null ? '' : `${point.ciUpper}`,
          significanceValues[getLiftSignificance(point.status)],
        ]);
      }
    }
    return compileCSV(lines);
  }

  protected getExportFilename(): string {
    const times = this.series.flatMap(({ points }) => points.map(({ time }) => time));
    const range = times.length
      ? `, ${new Date(Math.min(...times)).toISOString()} to ${new Date(Math.max(...times)).toISOString()}`
      : '';
    return `${escapeFileName(`${this.metricLabel}${range}`)}.csv`;
  }
}

export default ExperimentLiftChartExporter;
