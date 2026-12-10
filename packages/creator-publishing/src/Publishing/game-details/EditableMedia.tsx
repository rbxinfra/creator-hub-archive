import React, {
  type ChangeEvent,
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from 'react';
import NextLink from 'next/link';
import {
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { ImageAccept } from './mediaUpload';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const TooltipOpenDelayMs = 0;
const MediaMenuItemClassName = 'padding-x-small padding-y-[6px] radius-small min-height-[32px]';
const MediaMenuItemWithDescriptionClassName =
  'padding-x-small padding-y-[6px] radius-small min-height-[52px]';

const getRelativeUrl = (url: string): string => {
  const { pathname, search, hash } = new URL(url);
  return `${pathname}${search}${hash}`;
};

type TMediaOverflowMenuProps = {
  menuLabel: string;
  creatorHubUrl?: string;
  useInAppRouting: boolean;
  onUpload: VoidFunction;
  onRevertToDefault: VoidFunction;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isDisabled?: boolean;
  isRevertDisabled?: boolean;
};

const MediaOverflowMenu: FunctionComponent<TMediaOverflowMenuProps> = ({
  menuLabel,
  creatorHubUrl,
  useInAppRouting,
  onUpload,
  onRevertToDefault,
  isOpen,
  onOpenChange,
  isDisabled = false,
  isRevertDisabled = false,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);

  const handleUpload = useCallback(() => {
    onUpload();
    onOpenChange(false);
  }, [onOpenChange, onUpload]);

  const handleRevertToDefault = useCallback(() => {
    onRevertToDefault();
    onOpenChange(false);
  }, [onOpenChange, onRevertToDefault]);

  return (
    <Popover open={isOpen && !isDisabled} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <IconButton
          type='button'
          icon='icon-regular-plus-large'
          ariaLabel={menuLabel}
          variant='Standard'
          size='Small'
          isCircular
          isDisabled={isDisabled}
        />
      </PopoverTrigger>
      <PopoverContent side='right' align='start' sideOffset={8} ariaLabel={menuLabel}>
        <Menu
          size='Small'
          className='width-[221px] bg-surface-200 padding-xsmall radius-medium clip'>
          <MenuItem
            value='upload'
            title={translate('Action.Upload')}
            onSelect={handleUpload}
            className={MediaMenuItemClassName}
          />
          <MenuItem
            value='revert'
            title={translate('Action.RevertToDefault')}
            onSelect={handleRevertToDefault}
            disabled={isRevertDisabled}
            className={MediaMenuItemClassName}
          />
          {creatorHubUrl !== undefined && (
            <>
              <div className='margin-x-[-4px] padding-y-xsmall'>
                <MenuSeparator />
              </div>
              <PopoverClose asChild>
                {useInAppRouting ? (
                  <MenuItem
                    asChild
                    value='edit-on-creator-hub'
                    title={translate('Label.MoreControls')}
                    className={MediaMenuItemClassName}>
                    <NextLink href={getRelativeUrl(creatorHubUrl)} className='no-underline' />
                  </MenuItem>
                ) : (
                  <MenuItem
                    as='a'
                    href={creatorHubUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    value='edit-on-creator-hub'
                    title={translate('Label.MoreControls')}
                    description={translate('Action.EditOnCreatorHub')}
                    className={MediaMenuItemWithDescriptionClassName}
                  />
                )}
              </PopoverClose>
            </>
          )}
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

type TEditableMediaProps = {
  imageUrl?: string;
  fitIconAspectRatio?: boolean;
  label: string;
  menuLabel: string;
  infoTooltipTitle: ReactNode;
  infoTooltipAriaLabel: string;
  creatorHubUrl?: string;
  useInAppRouting: boolean;
  onUpload: (file: File) => void;
  onRevertToDefault: VoidFunction;
  isMenuDisabled?: boolean;
  isRevertDisabled?: boolean;
};

const EditableMedia: FunctionComponent<TEditableMediaProps> = ({
  imageUrl,
  fitIconAspectRatio = false,
  label,
  menuLabel,
  infoTooltipTitle,
  infoTooltipAriaLabel,
  creatorHubUrl,
  useInAppRouting,
  onUpload,
  onRevertToDefault,
  isMenuDisabled = false,
  isRevertDisabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const handleMenuOpenChange = useCallback((open: boolean) => {
    setIsMenuOpen(open);
    if (open) {
      setIsTooltipOpen(false);
    }
  }, []);
  const handleTooltipOpenChange = useCallback(
    (open: boolean) => setIsTooltipOpen(open && !isMenuOpen),
    [isMenuOpen],
  );

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file !== undefined) {
        onUpload(file);
      }
    },
    [onUpload],
  );

  const mediaMenu = (
    <MediaOverflowMenu
      menuLabel={menuLabel}
      creatorHubUrl={creatorHubUrl}
      useInAppRouting={useInAppRouting}
      onUpload={handleOpenFilePicker}
      onRevertToDefault={onRevertToDefault}
      isOpen={isMenuOpen}
      onOpenChange={handleMenuOpenChange}
      isDisabled={isMenuDisabled}
      isRevertDisabled={isRevertDisabled}
    />
  );

  const mediaCard = (
    <div className='flex basis-0 grow-1 min-width-0 items-center gap-medium padding-medium stroke-standard [border-color:var(--color-stroke-contrast-alpha)] radius-medium'>
      <div
        className={`flex height-1600 shrink-0 items-center justify-center radius-medium bg-shift-200 clip ${fitIconAspectRatio ? 'aspect-1-1' : 'aspect-16-9'}`}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=''
            className={
              fitIconAspectRatio
                ? 'size-full [object-fit:cover] [.studio-webview_&]:[object-fit:contain]'
                : 'size-full [object-fit:cover]'
            }
          />
        ) : (
          <Icon name='icon-regular-image' size='Large' className='content-muted' />
        )}
        {/* Foundation has no file picker; a hidden native input is required to open the OS dialog. */}
        <input
          ref={fileInputRef}
          type='file'
          accept={ImageAccept}
          aria-label={menuLabel}
          className='hidden'
          onChange={handleFileChange}
        />
      </div>
      <span className='min-width-0 text-title-medium content-default'>{label}</span>
      <div className='margin-left-auto shrink-0'>{mediaMenu}</div>
    </div>
  );

  return (
    <Tooltip
      position='bottom-center'
      title={infoTooltipTitle}
      ariaLabel={infoTooltipAriaLabel}
      delayDurationMs={TooltipOpenDelayMs}
      open={isTooltipOpen}
      onOpenChange={handleTooltipOpenChange}
      contentClassName='text-wrap text-truncate-none no-clip text-align-x-left'>
      <TooltipTrigger asChild>{mediaCard}</TooltipTrigger>
    </Tooltip>
  );
};

export default EditableMedia;
