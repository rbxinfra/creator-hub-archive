import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { AnalyticsPageTitle } from '@modules/charts-generic/layout/AnalyticsPageTitle';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { decodeDataCaptureKeyPathSegment } from '@modules/miscellaneous/urls/creatorHub';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import { dataCaptureApiClient, type DataCaptureApiClient } from '../clients/dataCaptureApiClient';
import { DataCaptureHomeTabs, resolveDataCaptureHomeTab } from '../constants/dataCaptureHomeTabs';
import {
  isDataCaptureRequestListEmpty,
  useGetDataCaptureRequests,
} from '../hooks/useDataCaptureClientRequests';
import useObservabilityDataCapturesAccess from '../hooks/useObservabilityDataCapturesAccess';
import DataCaptureClientProvider from './DataCaptureClientProvider';
import DataCaptureCreateLink from './DataCaptureCreateLink';

export type ObservabilityDataCapturesPageVariant = 'list' | 'create' | 'edit';

type ObservabilityDataCapturesPageTitleProps = {
  variant: ObservabilityDataCapturesPageVariant;
};

type ObservabilityDataCapturesPageTitleWithClientProps = ObservabilityDataCapturesPageTitleProps & {
  client?: DataCaptureApiClient;
};

const ObservabilityDataCapturesPageTitleContent = ({
  variant,
}: ObservabilityDataCapturesPageTitleProps) => {
  const { canShow, universeId } = useObservabilityDataCapturesAccess();
  const requests = useGetDataCaptureRequests(universeId);
  const { query } = useRouter();
  const dataCaptureKey =
    typeof query.dataCaptureKey === 'string'
      ? decodeDataCaptureKeyPathSegment(query.dataCaptureKey)
      : undefined;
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
  const description = tPendingTranslation(
    'Request data captures to diagnose your experience.',
    'Page description on the Data captures index, shown beside the create action.',
    translationKey('Description.DataCapturesPage', TranslationNamespace.AnalyticsObservability),
  );

  if (!canShow) {
    return null;
  }

  const title = <AnalyticsPageTitle text={titleByVariant[variant]} />;
  if (variant !== 'list') {
    return title;
  }

  const activeTab = resolveDataCaptureHomeTab(query.tab);
  // The Requests tab puts this action in its empty state. The Data collected tab has no empty
  // state, so the action stays in the title even when there are no requests.
  const showHeaderCreate =
    canShow &&
    (!isDataCaptureRequestListEmpty(requests) || activeTab === DataCaptureHomeTabs.Collected);
  return (
    <div className='flex flex-row items-center justify-between gap-medium width-full'>
      <div className='flex flex-col width-full gap-y-xsmall'>
        {title}
        <div className='text-body-large content-default padding-y-small'>{description}</div>
      </div>
      {showHeaderCreate ? <DataCaptureCreateLink universeId={universeId} /> : null}
    </div>
  );
};

const TranslatedObservabilityDataCapturesPageTitle = withNamespaceSwitchedTranslation(
  ObservabilityDataCapturesPageTitleContent,
  [
    TranslationNamespace.Navigation,
    TranslationNamespace.Analytics,
    TranslationNamespace.AnalyticsObservability,
  ],
);

const ObservabilityDataCapturesPageTitle = ({
  client = dataCaptureApiClient,
  ...props
}: ObservabilityDataCapturesPageTitleWithClientProps) => (
  <DataCaptureClientProvider client={client}>
    <TranslatedObservabilityDataCapturesPageTitle {...props} />
  </DataCaptureClientProvider>
);

export default ObservabilityDataCapturesPageTitle;
