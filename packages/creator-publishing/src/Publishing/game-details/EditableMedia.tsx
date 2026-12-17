import React, {
  type ChangeEvent,
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useRef,
} from 'react';
import { Button, Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { ImageAccept } from './mediaUpload';

const TooltipOpenDelayMs = 0;

type TEditableMediaProps = {
  imageUrl?: string;
  fitIconAspectRatio?: boolean;
  label: string;
  infoTooltipTitle: ReactNode;
  infoTooltipAriaLabel: string;
  onUpload: (file: File) => void;
  isDisabled?: boolean;
};

const EditableMedia: FunctionComponent<TEditableMediaProps> = ({
  imageUrl,
  fitIconAspectRatio = false,
  label,
  infoTooltipTitle,
  infoTooltipAriaLabel,
  onUpload,
  isDisabled = false,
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
    <>
      <Tooltip
        position='bottom-center'
        title={infoTooltipTitle}
        ariaLabel={infoTooltipAriaLabel}
        delayDurationMs={TooltipOpenDelayMs}
        contentClassName='text-wrap text-truncate-none no-clip text-align-x-left'>
        <TooltipTrigger asChild>
          <Button
            type='button'
            variant='Utility'
            size='Large'
            aria-label={label}
            isDisabled={isDisabled}
            onClick={handleOpenFilePicker}
            className='basis-0 grow-1 min-width-0 !height-fit !padding-y-small !stroke-standard [border-color:var(--color-stroke-contrast-alpha)] !justify-start text-align-x-left'>
            <span className='flex items-center gap-medium'>
              <span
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
              </span>
              <span className='min-width-0 text-title-medium content-default'>{label}</span>
            </span>
          </Button>
        </TooltipTrigger>
      </Tooltip>
      {/* Foundation has no file picker; a hidden native input is required to open the OS dialog. */}
      <input
        ref={fileInputRef}
        type='file'
        accept={ImageAccept}
        aria-label={label}
        className='hidden'
        onChange={handleFileChange}
      />
    </>
  );
};

export default EditableMedia;
