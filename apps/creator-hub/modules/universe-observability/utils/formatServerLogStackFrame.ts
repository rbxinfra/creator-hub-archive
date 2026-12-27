import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ServerLogStackFrame } from '../types/ServerSession';

/** The same human-readable frame in the expanded row and the downloaded CSV. */
export const formatServerLogStackFrame = (
  frame: ServerLogStackFrame,
  translate: TranslationKeyToFormattedText,
): string => {
  const unknown = translate(
    translationKey('ServerDetailsPage.Logs.Unknown', TranslationNamespace.ServerManagement),
  );
  const filePath = frame.scriptPath || unknown;
  const lineNumber = frame.line != null && frame.line > 0 ? String(frame.line) : unknown;
  return frame.functionName
    ? translate(
        translationKey('ServerDetailsPage.Logs.Line', TranslationNamespace.ServerManagement),
        {
          filePath,
          lineNumber,
          functionName: frame.functionName,
        },
      )
    : translate(
        translationKey(
          'ServerDetailsPage.Logs.LineNoFunction',
          TranslationNamespace.ServerManagement,
        ),
        {
          filePath,
          lineNumber,
        },
      );
};
