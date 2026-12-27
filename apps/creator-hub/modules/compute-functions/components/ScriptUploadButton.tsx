import type { FC } from 'react';
import { useCallback, useRef } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  AcceptedScriptAccept,
  AcceptedScriptExtensions,
  MaxBundleUncompressedBytes,
} from '../constants/computeFunctionConstants';

export enum ScriptUploadError {
  InvalidFileType = 'InvalidFileType',
  FileTooLarge = 'FileTooLarge',
  ReadFailed = 'ReadFailed',
}

type ScriptUploadButtonProps = {
  onUpload: (code: string) => void;
  onError: (error: ScriptUploadError) => void;
  isDisabled?: boolean;
};

const readFileAsText = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unexpected file reader result'));
      }
    });
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsText(file);
  });

export const isAcceptedScriptFile = (file: File) =>
  AcceptedScriptExtensions.some((extension) => file.name.toLowerCase().endsWith(extension));

const ScriptUploadButton: FC<ScriptUploadButtonProps> = ({ onUpload, onError, isDisabled }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) {
        return;
      }
      // `accept` is only a file picker hint; users can still choose any file.
      if (!isAcceptedScriptFile(file)) {
        onError(ScriptUploadError.InvalidFileType);
        return;
      }
      if (file.size > MaxBundleUncompressedBytes) {
        onError(ScriptUploadError.FileTooLarge);
        return;
      }
      try {
        onUpload(await readFileAsText(file));
      } catch {
        onError(ScriptUploadError.ReadFailed);
      }
    },
    [onError, onUpload],
  );

  const label = tPendingTranslation(
    'Upload script',
    'Button that opens a file picker to load a .luau script into the code editor',
    translationKey('Action.UploadScript', TranslationNamespace.ComputeFunctions),
  );

  return (
    <>
      {/* oxlint-disable-next-line react/forbid-elements -- Foundation has no file input; this hidden native input backs the Upload script button. */}
      <input
        ref={inputRef}
        type='file'
        accept={AcceptedScriptAccept}
        aria-label={label}
        className='hidden'
        onChange={(event) => {
          void handleFiles(event.target.files);
          // Reset so re-selecting the same file fires onChange again.
          event.target.value = '';
        }}
      />
      <Button
        variant='Standard'
        size='Small'
        icon='icon-regular-arrow-up-from-line'
        onClick={() => inputRef.current?.click()}
        isDisabled={isDisabled}>
        {label}
      </Button>
    </>
  );
};

export default ScriptUploadButton;
