const toLuauStringLiteral = (value: string): string =>
  `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

/** The Luau a creator adds to their game to mark a capture for a request (API-1718). */
const buildDataCaptureSnippet = (requestKey: string): string =>
  [
    'local AnalyticsService = game:GetService("AnalyticsService")',
    '',
    `AnalyticsService:MarkPerformanceCapture(${toLuauStringLiteral(requestKey)})`,
  ].join('\n');

export default buildDataCaptureSnippet;
