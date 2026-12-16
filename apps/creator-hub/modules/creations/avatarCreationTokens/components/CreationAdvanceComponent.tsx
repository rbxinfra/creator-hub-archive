import type { FC } from 'react';
import React, { useState } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  Dialog,
  DialogTemplate,
  Divider,
  IconButton,
  InfoOutlinedIcon,
  Tooltip,
  Typography,
} from '@rbx/ui';
import { publishingAdvanceLink } from '../constants/LinkConstants';

export type TCreationAdvanceComponentProps = {
  publishingAdvance: number | undefined;
  creationFee: number | undefined;
};

const CreationAdvanceComponent: FC<React.PropsWithChildren<TCreationAdvanceComponentProps>> = ({
  publishingAdvance,
  creationFee,
}) => {
  const { translate } = useTranslation();

  const [showPublishAdvanceInfoDialog, setShowPublishAdvanceInfoDialog] = useState(false);

  return (
    <div>
      {/* Creation Advance */}
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large'>
        <div className='padding-right-xlarge'>
          <div className='flex items-center gap-xsmall'>
            <div className='text-heading-medium'>{translate('Label.CreationAdvance')}</div>
            <IconButton
              size='small'
              aria-label={translate('Label.CreationAdvance')}
              onClick={() => setShowPublishAdvanceInfoDialog(true)}>
              <InfoOutlinedIcon color='action' fontSize='small' />
            </IconButton>
          </div>
          <div className='text-body-medium content-muted'>
            {translate('Label.PublishAdvanceInfoShort')}
          </div>
        </div>
        <div className='flex items-center gap-small'>
          <Icon name='icon-filled-robux' size='Medium' data-testid='robux-icon' />
          <div data-testid='creation-advance' className='text-label-large'>
            {publishingAdvance !== undefined ? publishingAdvance.toLocaleString() : ''}
          </div>
        </div>
      </div>
      {/* Creation Fee */}
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large [margin-top:40px]'>
        <div className='padding-right-xlarge'>
          <div className='flex items-center gap-xsmall'>
            <div className='text-heading-medium'>{translate('Label.CreationFee')}</div>
            <Tooltip
              arrow
              placement='top'
              title={translate('Label.CreationFeeDescription', {
                item: translate('Label.AvatarCreationToken'),
              })}>
              <InfoOutlinedIcon color='action' fontSize='small' />
            </Tooltip>
          </div>
        </div>
        <div className='flex items-center gap-small'>
          <Icon name='icon-filled-robux' size='Medium' data-testid='robux-icon' />
          <div data-testid='creation-fee' className='text-label-large'>
            {creationFee !== undefined ? creationFee.toLocaleString() : ''}
          </div>
        </div>
      </div>
      <Dialog open={showPublishAdvanceInfoDialog}>
        <DialogTemplate
          onConfirm={() => setShowPublishAdvanceInfoDialog(false)}
          onCancel={() => {
            window.open(publishingAdvanceLink, '_blank');
            setShowPublishAdvanceInfoDialog(false);
          }}
          title=''
          content={
            <div className='[min-width:580px] [padding:0px_10px_10px_10px] content-emphasis'>
              <div className='text-heading-small'>
                {translate('Label.PublishAdvanceInfoDialogTitle')}
              </div>
              <Divider className='margin-y-medium' />
              <Typography>{translate('Label.PublishAdvanceInfoDialogInfo')}</Typography>
              <br />
              <br />
              <Typography>{translate('Label.PublishAdvanceInfoDialogExample')}</Typography>
              <img
                src={`${process.env.assetPathPrefix}/unifiedFeeSystem/PublishAdvanceInfoTable.webp`}
                alt='publish-advance-info-table'
                className='[max-width:100%] [height:auto] margin-top-[16px]'
              />
            </div>
          }
          confirmText={translate('Action.Ok')}
          cancelText={translate('Action.ViewDetails')}
        />
      </Dialog>
    </div>
  );
};

export default CreationAdvanceComponent;
