import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { CircularProgress, Typography } from '@rbx/ui';
import IpLoadError from '../../components/error/IpLoadError';
import { useIpLayoutContext } from '../../IpAppNavigationLayout';
import IpFamiliesBreadcrumbs from '../components/IpFamiliesBreadcrumbs';
import IpFamilyDetailsTabs from '../components/IpFamilyDetailsTabs';
import IpFamilyStatusChip from '../components/IpFamilyStatusChip';
import { useIpFamilyQuery } from '../hooks/ipFamily';

interface IpFamilyDetailsTabbedViewProps {
  isInventoryTabEnabled: boolean;
  isLicensesTabEnabled: boolean;
}

/**
 * Flagged tabbed layout of the IP family details page. The IP family details container renders this
 * when either tab flag is enabled. It replaces IpFamilyDetailsLegacyView once the tab flags are fully enabled.
 */
const IpFamilyDetailsTabbedView = ({
  isInventoryTabEnabled,
  isLicensesTabEnabled,
}: IpFamilyDetailsTabbedViewProps) => {
  const router = useRouter();
  const { id: rawId } = router.query;
  const id = typeof rawId === 'string' ? rawId : '';

  const ipFamilyReq = useIpFamilyQuery(id);

  const { setPageTitle } = useIpLayoutContext();
  useEffect(() => {
    if (ipFamilyReq.data?.name) {
      setPageTitle(<IpFamiliesBreadcrumbs pages={[{ title: ipFamilyReq.data.name }]} />);
    }
  }, [ipFamilyReq.data?.name, setPageTitle]);

  if (ipFamilyReq.error) {
    return <IpLoadError error={ipFamilyReq.error} />;
  }

  if (!ipFamilyReq.data) {
    return <CircularProgress />;
  }

  const ipFamily = ipFamilyReq.data;

  return (
    <div className='flex flex-col gap-medium'>
      <div className='flex flex-col items-start'>
        <Typography variant='h1' component='h1' gutterBottom>
          {ipFamily.name}
        </Typography>
        <IpFamilyStatusChip ipFamily={ipFamily} />
      </div>
      <IpFamilyDetailsTabs
        ipFamilyId={id}
        isInventoryTabEnabled={isInventoryTabEnabled}
        isLicensesTabEnabled={isLicensesTabEnabled}
      />
    </div>
  );
};

export default IpFamilyDetailsTabbedView;
