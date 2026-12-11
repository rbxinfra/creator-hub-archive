/* oxlint-disable rbx/no-hardcoded-translation-string -- Demo English, like the flag's text; unregistered keys render empty in prod. */
import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { z } from 'zod';
import { useFlag } from '@rbx/flags';
import { Button, Card, Icon, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  observabilityInsightMock,
  observabilityInsightMockSessionList,
} from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';

// Browser overrides bypass flag targeting. This insight describes only the plant demo.
const PLANT_DEMO_UNIVERSE_ID = 10_780_580_226;

const INSIGHT_FLAGS = {
  default: observabilityInsightMock,
  sessionList: observabilityInsightMockSessionList,
};

type InsightPlacement = keyof typeof INSIGHT_FLAGS;

const relatedIdsSchema = z.array(z.string().trim().min(1)).min(1).optional().catch(undefined);

const insightSchema = z.object({
  // The on/off switch: anything but true hides the card, so a placeholder can ship switched off.
  enabled: z.literal(true),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1).optional().catch(undefined),
  text: z.string().trim().min(1),
  sessionIds: relatedIdsSchema,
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

type Insight = NonNullable<ReturnType<typeof parseInsight>>;

const insightBody = ({ title, summary, text }: Insight) =>
  [title, summary, '', text].filter((line) => line !== undefined).join('\n');

// Demo stand-in for handing an insight to Build: the button copies the prompt for the
// demo's next act, which the presenter pastes into the agent.
// Observations only: the agent decides how to diagnose them.
const HANDOFF_PROMPTS: Record<InsightPlacement, (body: string) => string> = {
  sessionList: (body) =>
    `Creator Hub flagged these performance issues in my experience:\n\n${body}\n\n` +
    "Can you look into the game and figure out what's causing them?",
  default: (body) =>
    `Creator Hub has this insight about my experience:\n\n${body}\n\n` +
    'I agree with these findings. Fix these issues in the game.',
};

const COPIED_LABEL_MS = 2500;

const HANDOFF_LABELS = {
  idle: 'Hand off to Build',
  copied: 'Copied: paste it into Build',
  error: "Couldn't copy the prompt",
};

const HandoffButton: FC<{ prompt: string }> = ({ prompt }) => {
  const [status, setStatus] = useState<keyof typeof HANDOFF_LABELS>('idle');
  // One pending reset at a time, so a second click's label isn't cut short by the first click's timer.
  const resetTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(resetTimer.current), []);
  const copyPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setStatus('idle'), COPIED_LABEL_MS);
  }, [prompt]);
  const handleClick = useCallback(() => {
    void copyPrompt();
  }, [copyPrompt]);
  return (
    <Button
      type='button'
      variant='Emphasis'
      size='Medium'
      className='self-start'
      onClick={handleClick}>
      {HANDOFF_LABELS[status]}
    </Button>
  );
};

// Session IDs are UUIDs; their first 8 characters tell the few related sessions apart, and the link's
// title carries the full ID.
const SESSION_ID_PREVIEW_LENGTH = 8;

const getSessionHref = (id: string) =>
  dashboard.getClientSessionDetailsUrl(PLANT_DEMO_UNIVERSE_ID, id);

const RelatedLinks: FC<{ label: string; ids: string[]; getHref: (id: string) => string }> = ({
  label,
  ids,
  getHref,
}) => (
  <div className='flex flex-col gap-xsmall'>
    <h3 className='margin-none text-label-medium content-emphasis'>{label}</h3>
    <ul className='flex wrap gap-small margin-none padding-none [list-style:none]'>
      {ids.map((id) => (
        <li key={id}>
          <Link asChild size='Medium' color='Standard' underline='always'>
            <NextLink href={getHref(id)} title={id}>
              {id.slice(0, SESSION_ID_PREVIEW_LENGTH)}
            </NextLink>
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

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
        {insight.sessionIds && (
          <RelatedLinks
            label='Related sessions'
            ids={insight.sessionIds}
            getHref={getSessionHref}
          />
        )}
        <HandoffButton prompt={HANDOFF_PROMPTS[placement](insightBody(insight))} />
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
