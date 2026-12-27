import {
  AceDagExecutionError,
  isAceDagExecutionError,
  type AceDagComplexityContext,
  type AceDagComplexityLimitKind,
  type AceDagExecutionErrorContext,
  type AceDagExecutionErrorDetails,
  type AceDagExecutionErrorRawContext,
  type AceDagExecutionErrorSource,
} from '@rbx/creator-analytics/core';

export type {
  AceDagComplexityContext,
  AceDagComplexityLimitKind,
  AceDagExecutionErrorContext,
  AceDagExecutionErrorDetails,
  AceDagExecutionErrorRawContext,
  AceDagExecutionErrorSource,
};

export { isAceDagExecutionError };

export default AceDagExecutionError;
