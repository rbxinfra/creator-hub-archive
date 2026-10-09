import type { FC } from 'react';
import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ClientSessionMemoryDumpChart from './ClientSessionMemoryDumpChart';
import ClientSessionMicroprofilerDumpChart from './ClientSessionMicroprofilerDumpChart';
import ClientSessionTimelineLogsTable from './ClientSessionTimelineLogsTable';

export const ClientSessionDetailsCardId = {
  Microprofiler: 'microprofiler',
  Memory: 'memory',
  ClientLogs: 'clientLogs',
} as const;

export type ClientSessionDetailsCardId =
  (typeof ClientSessionDetailsCardId)[keyof typeof ClientSessionDetailsCardId];

/**
 * What every card is handed, whatever it draws. A card that comes to need something else adds it
 * here rather than to a prop list of its own, so one change reaches every card at once.
 */
export type ClientSessionDetailsCardContext = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

export type ClientSessionDetailsCardRenderProps = ClientSessionDetailsCardContext & {
  readonly titleLabel: string;
};

/** Keeps translation arguments literal at each call site so the translation scanner can read them. */
type ClientSessionDetailsCardLabelSpec = (
  tPendingTranslation: TPendingTranslationFunction,
) => string;

/**
 * Everything a card type declares about itself. Adding a card is one entry in
 * `CLIENT_SESSION_DETAILS_CARD_SPECS` — nothing else on the page is written per card.
 *
 * A card's width is not declared here: widths belong to the row slots a reader arranges cards into,
 * so they live in the layout rather than in the catalog.
 */
type ClientSessionDetailsCardSpec = {
  readonly id: ClientSessionDetailsCardId;
  readonly Component: FC<ClientSessionDetailsCardRenderProps>;
  /** Whether a reader who has never edited their sources sees this card. */
  readonly defaultEnabled: boolean;
  readonly title: ClientSessionDetailsCardLabelSpec;
  /** Only for a card the source picker should name differently from the card's own heading. */
  readonly source?: ClientSessionDetailsCardLabelSpec;
};

const CLIENT_SESSION_DETAILS_CARD_SPECS: readonly ClientSessionDetailsCardSpec[] = [
  {
    id: ClientSessionDetailsCardId.Microprofiler,
    Component: ClientSessionMicroprofilerDumpChart,
    defaultEnabled: true,
    title: (tPendingTranslation) =>
      tPendingTranslation(
        'Microprofiler dump',
        'Heading and source-picker label for client session MicroProfiler data.',
        translationKey(
          'Heading.ClientSessionMicroprofilerDump',
          TranslationNamespace.ServerManagement,
        ),
      ),
  },
  {
    id: ClientSessionDetailsCardId.Memory,
    Component: ClientSessionMemoryDumpChart,
    defaultEnabled: true,
    title: (tPendingTranslation) =>
      tPendingTranslation(
        'Client memory dump',
        'Heading for a chart showing client session memory data.',
        translationKey('Heading.ClientSessionMemoryDump', TranslationNamespace.ServerManagement),
      ),
    source: (tPendingTranslation) =>
      tPendingTranslation(
        'Memory dump',
        'Source-picker label for client session memory data.',
        translationKey(
          'Label.ClientSessionMemoryDumpSource',
          TranslationNamespace.ServerManagement,
        ),
      ),
  },
  {
    id: ClientSessionDetailsCardId.ClientLogs,
    Component: ClientSessionTimelineLogsTable,
    defaultEnabled: true,
    title: (tPendingTranslation) =>
      tPendingTranslation(
        'Client logs',
        'Heading and source-picker label for the logs the player client reported during a client session.',
        translationKey('Heading.ClientSessionClientLogs', TranslationNamespace.ServerManagement),
      ),
  },
];

/** A card spec with its labels translated, which is all the rest of the page reads. */
export type ClientSessionDetailsCardDefinition = {
  readonly id: ClientSessionDetailsCardId;
  readonly titleLabel: string;
  readonly sourceLabel: string;
  readonly defaultEnabled: boolean;
  readonly Component: FC<ClientSessionDetailsCardRenderProps>;
};

export const useClientSessionDetailsCardCatalog =
  (): readonly ClientSessionDetailsCardDefinition[] => {
    const { tPendingTranslation } = useTranslationWrapper(useTranslation());

    return useMemo(
      () =>
        CLIENT_SESSION_DETAILS_CARD_SPECS.map(
          ({ Component, defaultEnabled, id, source, title }) => {
            const titleLabel = title(tPendingTranslation);
            return {
              id,
              titleLabel,
              // A card whose heading already names its source does not need to say it twice.
              sourceLabel: source ? source(tPendingTranslation) : titleLabel,
              defaultEnabled,
              Component,
            };
          },
        ),
      [tPendingTranslation],
    );
  };
