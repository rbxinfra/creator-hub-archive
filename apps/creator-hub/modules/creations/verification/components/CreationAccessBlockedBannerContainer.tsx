import useCreationAccessMetadata from '../hooks/useCreationAccessMetadata';
import CreationAccessBlockedBanner from './CreationAccessBlockedBanner';

const CreationAccessBlockedBannerContainer = () => {
  const { data, isPending, isError } = useCreationAccessMetadata();

  if (isPending) {
    return null;
  }

  if (isError && data === undefined) {
    return null;
  }

  return <CreationAccessBlockedBanner data={data} />;
};

export default CreationAccessBlockedBannerContainer;
