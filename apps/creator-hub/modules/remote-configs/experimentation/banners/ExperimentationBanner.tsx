import type { ReactNode } from 'react';
import { useCallback, useMemo } from 'react';
import { Banner, ContextBanner, Link as FoundationLink, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Alert, AlertTitle, Button, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import useLocale from '@modules/charts-generic/context/useLocale';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import StopExperimentButton from '../components/StopExperimentButton';
import type { BannerContext, BannerCopyArgs } from './bannerRegistry';
import { bannerRegistry } from './bannerRegistry';
import type { BannerSpec } from './bannerRules';

type ExperimentationBannerProps = {
  banner: BannerSpec;
  context: BannerContext;
};

const ExperimentationBanner = ({ banner, context }: ExperimentationBannerProps) => {
  const { translate, translateHTML, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const definition = bannerRegistry[banner.id];
  const learnMoreUrl =
    banner.actions.includes('learnMore') && definition.learnMoreUrl
      ? definition.learnMoreUrl(context)
      : undefined;

  const learnMoreLink = useCallback(
    (chunks: ReactNode) =>
      learnMoreUrl ? (
        <Link href={learnMoreUrl} target='_blank'>
          {chunks}
        </Link>
      ) : (
        chunks
      ),
    [learnMoreUrl],
  );

  const copyArgs: BannerCopyArgs = useMemo(
    () => ({
      context,
      translate,
      translateHTML,
      tPendingTranslation,
      formatDate: (date) => (date ? formatDate(date, locale) : ''),
      formatPercent: (value) =>
        formatNumberWithSpec(
          value,
          {
            abbreviate: false,
            numberFormatOptions: {
              style: 'percent',
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            },
          },
          { locale, translate },
        ),
      learnMoreLink,
    }),
    [context, learnMoreLink, locale, tPendingTranslation, translate, translateHTML],
  );

  const title = definition.title?.(copyArgs);
  const description = definition.description?.(copyArgs);

  const makeDecisionButton =
    banner.actions.includes('makeDecision') && context.experimentId ? (
      <StopExperimentButton
        buttonLabel={translate(
          translationKey(
            'Label.StopExperimentButton.MakeDecision',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}
        buttonColor='primaryBrand'
        buttonVariant='contained'
        experimentId={context.experimentId}
      />
    ) : undefined;

  const learnMoreLabel = translate(
    translationKey('Label.LearnMore', TranslationNamespace.UniverseConfigAndExperimentation),
  );
  const hasLearnMoreAction = !!learnMoreUrl && !definition.isLearnMoreInline;
  const learnMoreAction = hasLearnMoreAction ? (
    <FoundationLink href={learnMoreUrl} target='_blank' rel='noopener noreferrer'>
      {learnMoreLabel}
    </FoundationLink>
  ) : undefined;

  const { appearance } = definition;
  if (appearance.component === 'contextBanner') {
    // ContextBanner uses the available width and wraps copy instead of clamping Banner titles.
    return (
      <ContextBanner
        className='width-full'
        aria-live='polite'
        variant='Emphasis'
        leading={<Icon name={appearance.icon} />}
        trailing={
          learnMoreAction || makeDecisionButton ? (
            <div className='flex items-center gap-small wrap'>
              {learnMoreAction}
              {makeDecisionButton}
            </div>
          ) : undefined
        }>
        <div className='flex flex-col gap-xxsmall'>
          {title && <span className='text-title-medium'>{title}</span>}
          {description && <div className='text-body-small'>{description}</div>}
        </div>
      </ContextBanner>
    );
  }

  if (appearance.component === 'banner') {
    return (
      <Banner
        className='width-full'
        aria-live='polite'
        density={appearance.density}
        title={title}
        description={description}
        leading={<Icon name={appearance.icon} />}
        trailing={makeDecisionButton}
        actions={learnMoreAction}
      />
    );
  }

  const learnMoreButton = hasLearnMoreAction ? (
    <Link href={learnMoreUrl} target='_blank'>
      <Button variant='contained' color='secondary'>
        {learnMoreLabel}
      </Button>
    </Link>
  ) : undefined;

  return (
    <Alert
      variant={appearance.variant}
      severity={definition.severity}
      className='width-full'
      action={
        makeDecisionButton || learnMoreButton ? (
          <>
            {learnMoreButton}
            {makeDecisionButton}
          </>
        ) : undefined
      }>
      {title ? (
        <>
          <AlertTitle>{title}</AlertTitle>
          <Typography
            component='div'
            className='margin-top-[var(--size-150)]'
            variant='smallLabel1'>
            {description}
          </Typography>
        </>
      ) : (
        description
      )}
    </Alert>
  );
};

export default ExperimentationBanner;
