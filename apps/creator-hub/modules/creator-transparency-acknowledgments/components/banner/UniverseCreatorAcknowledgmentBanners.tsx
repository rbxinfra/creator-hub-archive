import { useMemo } from 'react';
import { Grid } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import { useBannerAcknowledgmentsLocalStorage } from '../../hooks/useCreatorAcknowledgmentsLocalStorage';
import useUniverseCreatorAcknowledgments from '../../hooks/useUniverseCreatorAcknowledgments';
import SelectEvictionBanner from './SelectEvictionBanner';

type UniverseCreatorAcknowledgmentBannersProps = {
  universeId: number;
};

const UniverseCreatorAcknowledgmentBanners = ({
  universeId,
}: UniverseCreatorAcknowledgmentBannersProps) => {
  const { status } = useAuthentication();
  const isAuthenticated = status === 'success';
  const enabled = isAuthenticated && universeId > 0;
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
