import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import {
  Button,
  DialogBody,
  DialogFooter,
  DialogTitle,
  IconButton,
  TextArea,
  TextInput,
} from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TCreatedShareLinkDialogProps = {
  shareLink: string;
  close: VoidFunction;
  copyLink: (link: string) => void;
  isMarketplaceLink?: boolean;
  secondaryAction?: React.ReactNode;
};

const CreatedShareLinkDialog: FunctionComponent<TCreatedShareLinkDialogProps> = ({
  shareLink,
  copyLink,
  close,
  isMarketplaceLink = false,
  secondaryAction,
}) => {
  const { translate } = useTranslation();

  const copyShareLink = useCallback(() => {
    if (shareLink) {
      copyLink(shareLink);
    }
  }, [copyLink, shareLink]);

  const copyButton = (
    <IconButton
      icon='icon-regular-two-stacked-squares'
      ariaLabel={translate('Action.Copy')}
      variant='Standard'
      size='Medium'
      className='shrink-0'
      onClick={copyShareLink}
    />
  );

  return (
    <>
      <DialogBody className='flex flex-col gap-medium'>
        <DialogTitle className='text-heading-small margin-y-none'>
          {translate('Heading.ShareYourLinkV2')}
        </DialogTitle>
        <span className='text-body-medium content-muted'>
          {isMarketplaceLink
            ? translate('Description.ShareYourAvatarItemLink')
            : translate('Description.ShareYourLink')}
        </span>
        {isMarketplaceLink ? (
          // TextArea has no trailing slot, so the copy button is positioned inside it.
          <div className='relative' data-testid='share-link-field'>
            <TextArea
              size='Large'
              id='share-link'
              aria-label={translate('Heading.ShareYourLinkV2')}
              value={shareLink}
              readOnly
              rows={2}
              data-testid='share-link'
              textareaClassName='[word-break:break-all] [resize:none] padding-right-[48px]'
            />
            <div className='absolute top-[4px] right-[4px]'>{copyButton}</div>
          </div>
        ) : (
          <TextInput
            size='Large'
            id='share-link'
            aria-label={translate('Heading.ShareYourLinkV2')}
            value={shareLink}
            readOnly
            data-testid='share-link'
            trailingIconNode={copyButton}
          />
        )}
      </DialogBody>
      <DialogFooter className='flex flex-row justify-end gap-small'>
        {secondaryAction}
        <Button variant='Emphasis' size='Medium' onClick={close}>
          {translate('Action.Done')}
        </Button>
      </DialogFooter>
    </>
  );
};

export default withTranslation(CreatedShareLinkDialog, [TranslationNamespace.ShareLinksManagement]);
