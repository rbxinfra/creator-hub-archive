import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Button, Snackbar } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import HighlightingCodeBlock, {
  HighlightingCodeBlockLanguage,
} from '@modules/charts-generic/components/HighlightingCodeBlock/HighlightingCodeBlock';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { DataCaptureRequestFormValues } from '../types/dataCaptureRequestFormValues';
import buildDataCaptureSnippet from '../utils/buildDataCaptureSnippet';
import DataCaptureActionBar from './DataCaptureActionBar';

type DataCaptureAddToCodeStepProps = {
  actionBarContainer: HTMLElement | null;
  copyLabel: string;
  doneLabel: string;
  onDone: () => void;
};

const DataCaptureAddToCodeStep: FC<DataCaptureAddToCodeStepProps> = ({
  actionBarContainer,
  copyLabel,
  doneLabel,
  onDone,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { control } = useFormContext<DataCaptureRequestFormValues>();
  const requestKey = useWatch({ control, name: 'key' });
  const snippet = buildDataCaptureSnippet(requestKey);
  const [isCopied, setIsCopied] = useState(false);
  const closeCopiedMessage = useCallback(() => {
    setIsCopied(false);
  }, []);
  const onCopy = useCallback(() => {
    navigator.clipboard.writeText(snippet).then(
      () => {
        setIsCopied(true);
      },
      () => undefined,
    );
  }, [snippet]);
  const title = translate(translationKey('Label.CodeSnippet', TranslationNamespace.Analytics));
  const copiedLabel = translate(
    translationKey('Toast.SnippetCopied', TranslationNamespace.Analytics),
  );
  const description = tPendingTranslation(
    "Call this from a Script or a LocalScript where you want a capture, and only sessions and servers that match this request's targeting capture data; the call does nothing in Studio.",
    'Helper text under the data capture Luau snippet explaining where to call it and when it captures data.',
    translationKey('Description.DataCapture.SnippetPending', TranslationNamespace.Analytics),
  );

  return (
    <div className='flex flex-col gap-large'>
      {isCopied ? (
        <Snackbar title={copiedLabel} shouldAutoDismiss onClose={closeCopiedMessage} />
      ) : null}
      <div className='margin-none text-title-medium'>{title}</div>
      <div className='stroke-standard stroke-default padding-medium radius-medium'>
        <HighlightingCodeBlock
          code={snippet}
          codePreviewSnippet={snippet}
          language={HighlightingCodeBlockLanguage.Lua}
          expanded
        />
      </div>
      <div className='margin-none text-body-medium content-muted'>{description}</div>
      <Button
        type='button'
        variant='Standard'
        size='Medium'
        className='self-start'
        onClick={onCopy}>
        {copyLabel}
      </Button>
      <DataCaptureActionBar actionBarContainer={actionBarContainer}>
        <Button variant='Emphasis' type='button' size='Medium' onClick={onDone}>
          {doneLabel}
        </Button>
      </DataCaptureActionBar>
    </div>
  );
};

export default DataCaptureAddToCodeStep;
