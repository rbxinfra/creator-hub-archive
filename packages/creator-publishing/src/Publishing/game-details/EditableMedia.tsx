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
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import { ImageAccept } from './mediaUpload';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ConfigureItemNamespace = 'CreatorDashboard.ConfigureItem';
const TooltipOpenDelayMs = 0;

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
  isDisabled?: boolean;
};

const MediaOverflowMenu: FunctionComponent<TMediaOverflowMenuProps> = ({
  menuLabel,
  creatorHubUrl,
  useInAppRouting,
  onUpload,
  onRevertToDefault,
  isDisabled = false,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const { translateWithNamespace } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleUpload = useCallback(() => {
    onUpload();
    setIsMenuOpen(false);
  }, [onUpload]);

  const handleRevertToDefault = useCallback(() => {
    onRevertToDefault();
    setIsMenuOpen(false);
  }, [onRevertToDefault]);

  return (
    <Popover open={isMenuOpen && !isDisabled} onOpenChange={setIsMenuOpen}>
      <PopoverTrigger asChild>
        <IconButton
          type='button'
          icon='icon-regular-three-dots-horizontal'
          ariaLabel={menuLabel}
          variant='OverMedia'
          size='Small'
          isCircular
          isDisabled={isDisabled}
        />
      </PopoverTrigger>
      <PopoverContent side='right' align='start' sideOffset={8} ariaLabel={menuLabel}>
        <Menu size='Small'>
          <MenuItem
            value='upload'
            title={translateWithNamespace(ConfigureItemNamespace, 'Action.Upload')}
            onSelect={handleUpload}
          />
          <MenuItem
            value='revert'
            title={translate('Action.RevertToDefault')}
            onSelect={handleRevertToDefault}
          />
          {creatorHubUrl !== undefined && (
            <>
              <MenuSeparator />
              <PopoverClose asChild>
                {useInAppRouting ? (
                  <MenuItem
                    asChild
                    value='edit-on-creator-hub'
                    title={translate('Label.MoreControls')}>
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
                    trailing={<Icon name='icon-regular-arrow-up-right-from-square' size='Small' />}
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
  label: ReactNode;
  menuLabel: string;
  infoLabel: string;
  infoTooltipTitle: ReactNode;
  infoTooltipAriaLabel: string;
  creatorHubUrl?: string;
  useInAppRouting: boolean;
  onUpload: (file: File) => void;
  onRevertToDefault: VoidFunction;
  isMenuDisabled?: boolean;
  className?: string;
};

const EditableMedia: FunctionComponent<TEditableMediaProps> = ({
  imageUrl,
  label,
  menuLabel,
  infoLabel,
  infoTooltipTitle,
  infoTooltipAriaLabel,
  creatorHubUrl,
  useInAppRouting,
  onUpload,
  onRevertToDefault,
  isMenuDisabled = false,
  className,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className={`flex flex-col gap-small ${className ?? ''}`}>
      <div className='relative flex height-[150px] width-full items-center justify-center radius-medium bg-shift-200 clip [.studio-webview_&]:height-[110px]'>
        {imageUrl ? (
          <img src={imageUrl} alt='' className='size-full [object-fit:cover]' />
        ) : (
          <Icon name='icon-regular-image' size='Large' className='content-muted' />
        )}
        <div className='absolute right-[8px] top-[8px]'>
          <MediaOverflowMenu
            menuLabel={menuLabel}
            creatorHubUrl={creatorHubUrl}
            useInAppRouting={useInAppRouting}
            onUpload={handleOpenFilePicker}
            onRevertToDefault={onRevertToDefault}
            isDisabled={isMenuDisabled}
          />
        </div>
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
      <div className='flex items-center gap-xsmall'>
        <span className='text-body-medium content-default'>{label}</span>
        <Tooltip
          position='right-center'
          title={infoTooltipTitle}
          ariaLabel={infoTooltipAriaLabel}
          delayDurationMs={TooltipOpenDelayMs}
          contentClassName='text-wrap text-truncate-none no-clip text-align-x-left'>
          <TooltipTrigger asChild>
            <IconButton
              type='button'
              icon='icon-regular-circle-i'
              ariaLabel={infoLabel}
              variant='Utility'
              size='XSmall'
            />
          </TooltipTrigger>
        </Tooltip>
      </div>
    </div>
  );
};

export default EditableMedia;
