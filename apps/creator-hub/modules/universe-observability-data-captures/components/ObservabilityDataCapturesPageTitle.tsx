import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { AnalyticsPageTitle } from '@modules/charts-generic/layout/AnalyticsPageTitle';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import useObservabilityDataCapturesAccess from '../hooks/useObservabilityDataCapturesAccess';

export type ObservabilityDataCapturesPageVariant = 'list' | 'create' | 'edit';

type ObservabilityDataCapturesPageTitleProps = {
  variant: ObservabilityDataCapturesPageVariant;
};

const ObservabilityDataCapturesPageTitle = ({
  variant,
}: ObservabilityDataCapturesPageTitleProps) => {
  const { canShow } = useObservabilityDataCapturesAccess();
  const { query } = useRouter();
  const dataCaptureKey =
    typeof query.dataCaptureKey === 'string' ? query.dataCaptureKey : undefined;
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  useBreadcrumbRegistration(
    BreadcrumbItemType.DataCaptures,
    variant === 'edit' ? dataCaptureKey : undefined,
  );
  const titleByVariant = {
    list: tPendingTranslation(
      'Data captures',
      'Page title for the Observability data captures list.',
      translationKey('Heading.DataCaptures', TranslationNamespace.Navigation),
    ),
    create: translate(translationKey('Action.Create', TranslationNamespace.Analytics)),
    edit: translate(translationKey('Action.Edit', TranslationNamespace.Analytics)),
  } satisfies Record<ObservabilityDataCapturesPageVariant, FormattedText>;

  if (!canShow) {
    return null;
  }

  return <AnalyticsPageTitle text={titleByVariant[variant]} />;
};

export default withNamespaceSwitchedTranslation(ObservabilityDataCapturesPageTitle, [
  TranslationNamespace.Navigation,
  TranslationNamespace.Analytics,
]);
