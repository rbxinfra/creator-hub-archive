import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { Button, Snackbar } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import HighlightingCodeBlock, {
  HighlightingCodeBlockLanguage,
} from '@modules/charts-generic/components/HighlightingCodeBlock/HighlightingCodeBlock';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { DATA_CAPTURE_SNIPPET_PLACEHOLDER } from '../constants/dataCaptureFormConstants';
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
  const [isCopied, setIsCopied] = useState(false);
  const closeCopiedMessage = useCallback(() => {
    setIsCopied(false);
  }, []);
  const onCopy = useCallback(() => {
    navigator.clipboard.writeText(DATA_CAPTURE_SNIPPET_PLACEHOLDER).then(
      () => {
        setIsCopied(true);
      },
      () => undefined,
    );
  }, []);
  const title = translate(translationKey('Label.CodeSnippet', TranslationNamespace.Analytics));
  const copiedLabel = translate(
    translationKey('Toast.SnippetCopied', TranslationNamespace.Analytics),
  );
  const description = tPendingTranslation(
    'The snippet contents will be filled in later.',
    'Helper text under the data capture code block while the generated snippet is still a placeholder.',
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
          code={DATA_CAPTURE_SNIPPET_PLACEHOLDER}
          codePreviewSnippet={DATA_CAPTURE_SNIPPET_PLACEHOLDER}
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
