import { memo } from 'react';
import NextLink from 'next/link';
import { useTranslationWithNamespace } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import PageTitle from '@modules/monetization-shared/title';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';

// TODO: move to central URLs
const subscriptionsDocLink = '/docs/production/monetization/subscriptions';
const createSubscriptionLink = dashboard.getCreateExperienceSubscriptionUrl;

function SubscriptionsPageTitle() {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Creations);
  const { universeId } = useUniverseId();
  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);

  if (!universeId) {
    return null;
  }

  return (
    <PageTitle
      titleKey='Heading.Subscriptions'
      titleNamespace={TranslationNamespace.Navigation}
      subtitleKey='Description.TakeActionSubscriptions'
      subtitleNamespace={TranslationNamespace.Analytics}
      subtitleLink={subscriptionsDocLink}
      actionProps={{
        asChild: true,
        variant: 'Emphasis',
        isLoading: isLoadingPermissions,
        isDisabled: !permissions?.canMonetize,
        children: (
          <NextLink href={createSubscriptionLink(universeId)}>
            {translate('Action.Create')}
          </NextLink>
        ),
      }}
      className='wrap' // TODO: revisiting this once we iterate on creator hub layout
    />
  );
}

export default memo(SubscriptionsPageTitle);
