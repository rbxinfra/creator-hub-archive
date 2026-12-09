import { useCallback, useMemo, type FC } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { escapeFileName } from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ClientSessionSceneAnalysisDump } from '../types/ClientSessionDump';
import { serializeSessionCsv } from '../utils/serializeSessionCsv';
import SessionCsvDownloadButton from './SessionCsvDownloadButton';

type Props = {
  readonly captureId: string | undefined;
  readonly dump: ClientSessionSceneAnalysisDump | undefined;
};

const SceneAnalysisDownloadButton: FC<Props> = ({ captureId, dump }) => {
  const { ready, translate } = useTranslationWrapper(useTranslation());
  const label = translate(
    translationKey('Action.ExploreMode.DownloadCsv', TranslationNamespace.Analytics),
  );
  const header = useMemo(
    () => [
      translate(translationKey('Label.Id', TranslationNamespace.Analytics)),
      translate(translationKey('Label.Name', TranslationNamespace.Analytics)),
      translate(translationKey('Label.Value', TranslationNamespace.Analytics)),
      translate(translationKey('Label.ParentId', TranslationNamespace.Analytics)),
    ],
    [translate],
  );
  const getCsv = useCallback(() => {
    // Export the capture itself, not the synthetic root or "Other" nodes introduced for display.
    const rows =
      dump?.nodes.map(({ id, name, value, parentId }) => [id, name, value, parentId ?? '']) ?? [];
    return serializeSessionCsv([header, ...rows]);
  }, [dump, header]);
  if (!ready || !label) {
    return null;
  }
  const fileName =
    captureId && dump?.nodes.length && header.every(Boolean)
      ? `scene-analysis-${dump.query}-${dump.unit}-${escapeFileName(captureId)}.csv`
      : undefined;
  return (
    <SessionCsvDownloadButton label={label} tooltip={label} fileName={fileName} getCsv={getCsv} />
  );
};

export default withNamespaceSwitchedTranslation(SceneAnalysisDownloadButton, [
  TranslationNamespace.Analytics,
]);
