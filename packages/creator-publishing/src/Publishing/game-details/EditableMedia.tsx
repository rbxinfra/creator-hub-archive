import React, {
  type ChangeEvent,
  type FunctionComponent,
  type PointerEvent,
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
  isDisabled?: boolean;
  isRevertDisabled?: boolean;
};

const MediaOverflowMenu: FunctionComponent<TMediaOverflowMenuProps> = ({
  menuLabel,
  creatorHubUrl,
  useInAppRouting,
  onUpload,
  onRevertToDefault,
  isDisabled = false,
  isRevertDisabled = false,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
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
                    trailing={
                      <Icon
                        name='icon-regular-arrow-up-right-from-square'
                        size='Small'
                        className='self-start content-muted'
                      />
                    }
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
  isRevertDisabled?: boolean;
  className?: string;
};

const EditableMedia: FunctionComponent<TEditableMediaProps> = ({
  imageUrl,
  fitIconAspectRatio = false,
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
  isRevertDisabled = false,
  className,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const infoTooltipRef = useRef<HTMLDivElement>(null);
  const [isInfoTooltipOpen, setIsInfoTooltipOpen] = useState(false);
  const handleInfoTooltipOpenChange = useCallback((open: boolean) => {
    // Moving from the icon onto the label leaves the icon, which asks the tooltip to close.
    // Keep it open while the pointer is still on the label row.
    if (!open && (infoTooltipRef.current?.matches(':hover') ?? false)) {
      return;
    }
    setIsInfoTooltipOpen(open);
  }, []);
  const handleInfoTooltipAreaLeave = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && (infoTooltipRef.current?.contains(nextTarget) ?? false)) {
      return;
    }
    if (nextTarget instanceof Element && nextTarget.closest('[role="tooltip"]') !== null) {
      return;
    }
    setIsInfoTooltipOpen(false);
  }, []);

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
      <div
        className={
          fitIconAspectRatio
            ? 'relative width-full'
            : 'relative flex height-[150px] width-full items-center justify-center radius-medium bg-shift-200 clip [.studio-webview_&]:height-[110px]'
        }>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=''
            className={
              fitIconAspectRatio
                ? 'block width-full aspect-1-1 radius-medium bg-shift-200 [object-fit:cover] [.studio-webview_&]:[object-fit:contain]'
                : 'size-full [object-fit:cover]'
            }
          />
        ) : fitIconAspectRatio ? (
          <div className='flex width-full aspect-1-1 items-center justify-center radius-medium bg-shift-200'>
            <Icon name='icon-regular-image' size='Large' className='content-muted' />
          </div>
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
            isRevertDisabled={isRevertDisabled}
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
      <div
        ref={infoTooltipRef}
        className='inline-flex items-center gap-xsmall'
        onPointerEnter={() => setIsInfoTooltipOpen(true)}
        onPointerLeave={handleInfoTooltipAreaLeave}>
        <span className='text-body-medium content-default'>{label}</span>
        <Tooltip
          position='right-center'
          title={infoTooltipTitle}
          ariaLabel={infoTooltipAriaLabel}
          delayDurationMs={TooltipOpenDelayMs}
          open={isInfoTooltipOpen}
          onOpenChange={handleInfoTooltipOpenChange}
          contentClassName='text-wrap text-truncate-none no-clip text-align-x-left'>
          {/* The icon stays the anchor so the tooltip keeps its original position. */}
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
