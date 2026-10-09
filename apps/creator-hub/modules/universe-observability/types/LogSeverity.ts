export enum LogSeverity {
  Output = 0,
  Info = 1,
  Warning = 2,
  Error = 3,
}

/** Output and Info logs still appear in client session logs; creators just can't filter down to them. */
export const CLIENT_LOG_SEVERITIES = [LogSeverity.Warning, LogSeverity.Error] as const;
