import { useMemo, useCallback, useRef } from 'react';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import { Alert, AlertTitle, makeStyles, Button, Link, IconButton, CloseIcon } from '@rbx/ui';
import type {
  FormattedText,
  TPendingTranslationFunction,
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { useAuthentication } from '@modules/authentication/providers';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import useImpressionObserver from '../charts/hooks/useImpressionObserver';

const useStyles = makeStyles()(() => ({
  bannerContainer: {
    display: 'flex',
    width: '100%',
    marginBottom: 20,
  },
}));

export enum BannerSeverity {
  Info = 'info',
  Warning = 'warning',
  Error = 'error',
}

export enum BannerCategory {
  ExperienceStatus = 'ExperienceStatus',
  Geogating = 'Geogating',
  DataIssue = 'DataIssue',
}

/**
 * A published translation key, or a function that builds the title with `tPendingTranslation`
 * while the key is not published yet. The `tPendingTranslation` call has to live in the function
 * with literal English and description arguments, so the translation scanner can read it.
 */
export type BannerTitle =
  | TranslationKey
  | ((tPendingTranslation: TPendingTranslationFunction) => FormattedText);

export const resolveBannerTitle = (
  title: BannerTitle,
  translate: TranslationKeyToFormattedText,
  tPendingTranslation: TPendingTranslationFunction,
): FormattedText => (typeof title === 'function' ? title(tPendingTranslation) : translate(title));

export type BannerConfigurationWithoutKey = {
  titleKey: BannerTitle;
  descriptionKey: TranslationKey;
  severity: BannerSeverity;
  category?: BannerCategory;

  /**
   * If provided, a primary action will be displayed.
   */
  primaryActionConfig?: {
    text: TranslationKey;
    link: string;
  };

  /**
   * If provided, logs impression and click events with this key.
   */
  logKey?: string;

  /**
   * If provided, the banner can be dismissed by the user.
   * The key is used to store the dismissal state in local storage.
   */
  dismissalKey?: string;
};

export type BannerConfigurationWithoutKeyAndCategory = Omit<
  BannerConfigurationWithoutKey,
  'category'
>;

export type BannerConfiguration<T extends string> = { key: T } & BannerConfigurationWithoutKey;

const SingleStatusBanner = <T extends string>({
  bannerConfig,
  bannerClassNameOverride,
  universeId,
}: {
  bannerConfig: BannerConfiguration<T>;
  bannerClassNameOverride?: string;
  universeId?: number;
}) => {
  const {
    classes: { bannerContainer },
  } = useStyles();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { user } = useAuthentication();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const cardRef = useRef<HTMLDivElement>(null);

  const { titleKey, descriptionKey, severity, primaryActionConfig, dismissalKey, logKey } =
    bannerConfig;

  const [hasUserDismissed, setHasUserDismissed] = useLocalStorage(
    dismissalKey ? `${dismissalKey}-${user?.id}` : `statusBanner-${bannerConfig.key}-${user?.id}`,
    false,
  );

  const handleDismiss = useCallback(() => {
    setHasUserDismissed(true);
    if (logKey && universeId) {
      unifiedLogger.logClickEvent({
        eventName: 'analytics/banner/statusBannerDismiss',
        parameters: { name: logKey, universe_id: `${universeId}` },
      });
    }
  }, [setHasUserDismissed, logKey, unifiedLogger, universeId]);

  const primaryAction = useMemo(() => {
    if (!primaryActionConfig) {
      return null;
    }

    return (
      <Link
        href={primaryActionConfig.link}
        underline='none'
        color='inherit'
        onClick={() => {
          if (logKey && universeId) {
            unifiedLogger.logClickEvent({
              eventName: 'analytics/banner/statusBannerPrimaryActionClick',
              parameters: { name: logKey, universe_id: `${universeId}` },
            });
          }
        }}>
        <Button size='small' color='inherit'>
          {translate(primaryActionConfig.text)}
        </Button>
      </Link>
    );
  }, [primaryActionConfig, logKey, unifiedLogger, universeId, translate]);

  const dismissAction = useMemo(
    () =>
      dismissalKey ? (
        <IconButton aria-label='dismiss' color='inherit' onClick={handleDismiss} size='small'>
          <CloseIcon color='inherit' fontSize='small' />
        </IconButton>
      ) : null,
    [handleDismiss, dismissalKey],
  );

  const actionsBar = useMemo(() => {
    const actions = [];

    if (primaryAction) {
      actions.push(primaryAction);
    }

    if (dismissalKey) {
      actions.push(dismissAction);
    }

    if (actions.length === 0) {
      return undefined;
    }

    return (
      <Flex alignItems='center' gap={8}>
        {actions}
      </Flex>
    );
  }, [primaryAction, dismissAction, dismissalKey]);

  const sendImpressionEvent = useCallback(() => {
    if (!logKey || !universeId) {
      return;
    }
    unifiedLogger.logImpressionEvent({
      eventName: 'analytics/banner/statusBannerImpression',
      parameters: { name: logKey, universe_id: `${universeId}` },
    });
  }, [unifiedLogger, logKey, universeId]);

  useImpressionObserver(cardRef, sendImpressionEvent);

  if (hasUserDismissed) {
    return null;
  }

  return (
    <Alert
      severity={severity}
      variant='filled'
      className={bannerClassNameOverride ?? bannerContainer}
      action={actionsBar}
      ref={cardRef}>
      <AlertTitle>{resolveBannerTitle(titleKey, translate, tPendingTranslation)}</AlertTitle>
      {translate(descriptionKey)}
    </Alert>
  );
};

export const StatusBanners = <T extends string>({
  bannerConfigs,
  bannerClassNameOverride,
  universeId,
}: {
  bannerConfigs: BannerConfiguration<T>[];
  bannerClassNameOverride?: string;
  universeId?: number;
}) => {
  return bannerConfigs.map((bannerConfig) => (
    <SingleStatusBanner
      // A banner key may be configured under more than one category, so it is only unique
      // when paired with the category.
      key={`${bannerConfig.key}-${bannerConfig.category ?? ''}`}
      bannerConfig={bannerConfig}
      bannerClassNameOverride={bannerClassNameOverride}
      universeId={universeId}
    />
  ));
};
