import type { FC } from 'react';
import { useRouter } from 'next/router';
import { z } from 'zod';
import { useFlag } from '@rbx/flags';
import { Card, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  observabilityInsightMock,
  observabilityInsightMockSessionList,
} from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// Browser overrides bypass flag targeting. This insight describes only the plant demo.
const PLANT_DEMO_UNIVERSE_ID = 10_780_580_226;

const INSIGHT_FLAGS = {
  default: observabilityInsightMock,
  sessionList: observabilityInsightMockSessionList,
};

type InsightPlacement = keyof typeof INSIGHT_FLAGS;

const insightSchema = z.object({
  // The on/off switch: anything but true hides the card, so a placeholder can ship switched off.
  enabled: z.literal(true),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1).optional().catch(undefined),
  text: z.string().trim().min(1),
});

const parseInsight = (value: string | null) => {
  if (!value) {
    return null;
  }
  try {
    return insightSchema.parse(JSON.parse(value));
  } catch {
    return null;
  }
};

/** Demo-only insight. Its English text comes from the flag, so a YAML-only change can rewrite it. */
const PlantInsight: FC<{ placement: InsightPlacement }> = ({ placement }) => {
  const { value } = useFlag(INSIGHT_FLAGS[placement], { universeId: PLANT_DEMO_UNIVERSE_ID });
  const { ready, translate } = useTranslationWrapper(useTranslation());
  const insight = parseInsight(value);

  if (!ready || insight === null) {
    return null;
  }

  const label = translate(translationKey('Title.Insights', TranslationNamespace.Analytics));
  return (
    <Card density='Default' variant='Emphasis' role='note' aria-label={label}>
      <div className='flex flex-col gap-small [overflow-wrap:anywhere]'>
        <div className='flex items-center gap-xsmall text-label-small content-default'>
          <Icon name='icon-regular-nebula' size='Small' aria-hidden />
          <span>{label}</span>
        </div>
        <h2 className='margin-none text-title-medium content-emphasis'>{insight.title}</h2>
        {insight.summary && (
          <p className='margin-none text-label-medium content-default'>{insight.summary}</p>
        )}
        <p className='margin-none text-body-medium content-default [white-space:pre-line]'>
          {insight.text}
        </p>
      </div>
    </Card>
  );
};

const TranslatedPlantInsight = withNamespaceSwitchedTranslation(PlantInsight, [
  TranslationNamespace.Analytics,
]);

const ObservabilityInsightMockCard: FC<{ universeId: number; placement?: InsightPlacement }> = ({
  universeId,
  placement = 'default',
}) => {
  const { query } = useRouter();
  // The game provider can still hold the previous universe while a route change is loading.
  return universeId === PLANT_DEMO_UNIVERSE_ID && query.id === String(PLANT_DEMO_UNIVERSE_ID) ? (
    <TranslatedPlantInsight placement={placement} />
  ) : null;
};

export default ObservabilityInsightMockCard;
