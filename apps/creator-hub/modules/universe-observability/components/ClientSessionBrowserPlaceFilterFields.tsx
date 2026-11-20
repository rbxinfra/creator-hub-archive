import type { FC } from 'react';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import PlaceFilterFields from './PlaceFilterFields';

export type ClientSessionBrowserPlaceFilterFieldsProps = {
  readonly universeId: number;
};

const ClientSessionBrowserPlaceFilterFields: FC<ClientSessionBrowserPlaceFilterFieldsProps> = ({
  universeId,
}) => {
  const { control } = useSessionFilterFormContext();

  return (
    <PlaceFilterFields
      control={control}
      universeId={universeId}
      placeIdsName='placeIds'
      placeVersionsName='placeVersions'
    />
  );
};

export default ClientSessionBrowserPlaceFilterFields;
