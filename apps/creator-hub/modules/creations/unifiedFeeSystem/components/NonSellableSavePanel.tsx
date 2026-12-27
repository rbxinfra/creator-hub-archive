import { useRouter } from 'next/router';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { SaleLocationEnum } from '../helper/UnifiedFeeSystemConstants';
import SavePanel from './SavePanel';

interface NonSellableSavePanelProps {
  targetId: number;
  name: string;
  description: string;
  isBundle: boolean;
  displayInfoChanged: boolean;
  isSaveDisabled?: boolean;
}

function NonSellableSavePanel(props: NonSellableSavePanelProps) {
  const {
    targetId,
    name,
    description,
    isBundle,
    displayInfoChanged,
    isSaveDisabled = false,
  } = props;
  const { translate } = useTranslation();
  const router = useRouter();

  const handleCancelChanges = () => {
    router.back();
  };

  return (
    <div className='xxlarge:padding-right-[10%] width-full max-width-[1800px]'>
      <div className='flex'>
        <div className='margin-top-[40px]'>
          <Button variant='Standard' onClick={handleCancelChanges}>
            {translate('Action.Cancel')}
          </Button>
        </div>
        <div className='margin-left-[20px]'>
          <SavePanel
            updateDisplayInfoOnly
            isBundle={isBundle}
            targetId={targetId}
            name={name}
            description={description}
            collectibleItemId=''
            isOnSale={false}
            limit={0}
            isResellable={false}
            originalIsResellable={false}
            optionalPriceFloor={undefined}
            priceOffset={0}
            isFree={false}
            saleLocation={SaleLocationEnum.MarketplaceOnly}
            selectedPlaces={[]}
            isSaveDisabled={isSaveDisabled}
            collectiblesMetadata={undefined}
            optOutFromRegionalPricing={false}
            displayInfoChanged={displayInfoChanged}
          />
        </div>
      </div>
    </div>
  );
}

export default NonSellableSavePanel;
