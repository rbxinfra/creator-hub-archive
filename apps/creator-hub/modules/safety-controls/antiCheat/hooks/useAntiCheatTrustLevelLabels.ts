import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { AntiCheatTrustLevel } from '../antiCheatTrustLevels';

export type AntiCheatTrustLevelLabel = {
  name: string;
};

/** The creator-facing name of each device trust level. */
const useAntiCheatTrustLevelLabels = (): Record<AntiCheatTrustLevel, AntiCheatTrustLevelLabel> => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      [AntiCheatTrustLevel.Full]: {
        name: tPendingTranslation(
          'Full',
          'Name of the highest device trust level. A device at this level passed hardware attestation and its data is fully authenticated.',
          translationKey('Label.TrustLevelFull', TranslationNamespace.AntiCheat),
        ),
      },
      [AntiCheatTrustLevel.Standard]: {
        name: tPendingTranslation(
          'Standard',
          'Name of the device trust level for devices that support hardware attestation but whose data can’t be fully authenticated.',
          translationKey('Label.TrustLevelStandard', TranslationNamespace.AntiCheat),
        ),
      },
      [AntiCheatTrustLevel.None]: {
        name: tPendingTranslation(
          'None',
          'Name of the device trust level for devices that failed or don’t support hardware attestation. “None” means no trust.',
          translationKey('Label.TrustLevelNone', TranslationNamespace.AntiCheat),
        ),
      },
      [AntiCheatTrustLevel.Unknown]: {
        name: tPendingTranslation(
          'Unknown',
          'Name of the device trust level used when trust can’t be determined, for example on platforms that aren’t supported yet.',
          translationKey('Label.TrustLevelUnknown', TranslationNamespace.AntiCheat),
        ),
      },
    }),
    [tPendingTranslation],
  );
};

export default useAntiCheatTrustLevelLabels;
