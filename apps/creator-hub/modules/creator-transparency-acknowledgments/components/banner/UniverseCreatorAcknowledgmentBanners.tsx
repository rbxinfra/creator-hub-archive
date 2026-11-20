import { useMemo } from 'react';
import { Grid } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import type { GameDetailResponse } from '@modules/clients/games';
import { CreatorType } from '@modules/miscellaneous/common';
import { useGroupOwnershipQuery } from '@modules/react-query/groups/resolvedPermissionsQueries';
import { useBannerAcknowledgmentsLocalStorage } from '../../hooks/useCreatorAcknowledgmentsLocalStorage';
import useUniverseCreatorAcknowledgments from '../../hooks/useUniverseCreatorAcknowledgments';
import SelectEvictionBanner from './SelectEvictionBanner';

type UniverseCreatorAcknowledgmentBannersProps = {
  universeId: number;
  creator: GameDetailResponse['creator'];
};

const UniverseCreatorAcknowledgmentBanners = ({
  universeId,
  creator,
}: UniverseCreatorAcknowledgmentBannersProps) => {
  const { status, user } = useAuthentication();
  const userId = status === 'success' ? user?.id : undefined;
  const owningGroupId = creator?.type === CreatorType.Group ? creator.id : undefined;
  const { data: owningGroup, isError: isOwningGroupLookupError } = useGroupOwnershipQuery(
    owningGroupId,
    userId,
  );
  // Only the universe owner (the user, or the owner of the owning group) may list them. If the
  // group owner lookup fails, request anyway and let the acknowledgments endpoint decide.
  const mayBeUniverseOwner =
    userId != null &&
    (creator?.type === CreatorType.User
      ? creator.id === userId
      : owningGroupId != null &&
        (isOwningGroupLookupError || owningGroup?.owner?.userId === userId));
  const enabled = mayBeUniverseOwner && universeId > 0;
  const { data, isLoading, error } = useUniverseCreatorAcknowledgments(universeId, enabled);
  const { dismissAcks, filterAcks } = useBannerAcknowledgmentsLocalStorage();

  const banners = useMemo(
    () =>
      filterAcks(data?.items ?? []).flatMap((acknowledgment) => {
        const key = acknowledgment.id ?? JSON.stringify(acknowledgment);
        const values = acknowledgment.values;
        if (!values) {
          return [];
        } // Nothing to display? Shouldn't happen.
        switch (values.type) {
          case 'SelectGracePeriod':
            return [
              <SelectEvictionBanner
                key={key}
                acknowledgment={acknowledgment}
                values={values}
                onDismiss={() => dismissAcks([acknowledgment])}
              />,
            ];
          default:
            values.type satisfies never;
            return [];
        }
      }),
    [data?.items, dismissAcks, filterAcks],
  );

  if (!enabled || isLoading || error || banners.length === 0) {
    return null;
  }

  // The overview page lays out its sections as items of a WebBlox Grid container.
  return (
    <Grid item XSmall={12}>
      <div className='flex flex-col gap-medium'>{banners}</div>
    </Grid>
  );
};

export default UniverseCreatorAcknowledgmentBanners;
