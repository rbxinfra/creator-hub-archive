import type { FC } from 'react';
import { useCallback, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import CodeEditor from '@modules/charts-generic/components/CodeEditors/CodeEditor';
import CodeEditorSupportedLanguages from '@modules/charts-generic/components/CodeEditors/CodeEditorSupportedLanguages';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { JourneyFormStages, ParseStagesJsonResult } from '../journeyStagesJson';
import {
  JOURNEY_STAGES_JSON_EXAMPLE,
  parseStagesJson,
  prettyPrintJson,
} from '../journeyStagesJson';
import { translateNodeNameError } from '../journeyValidation';

type JourneyStagesJsonEditorDialogProps = {
  readonly open: boolean;
  readonly initialValue: string;
  readonly onCancel: () => void;
  readonly onConfirm: (stages: JourneyFormStages) => void;
};

const JourneyStagesJsonEditorDialogContent: FC<
  Omit<JourneyStagesJsonEditorDialogProps, 'open'>
> = ({ initialValue, onCancel, onConfirm }) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  const translateParseError = useCallback(
    (result: Exclude<ParseStagesJsonResult, { ok: true }>): string => {
      switch (result.error) {
        case 'invalidJson':
          return tPendingTranslation(
            'Enter valid JSON.',
            'Validation error when journey stages JSON cannot be parsed',
            translationKey('Error.JourneyJsonInvalid', TranslationNamespace.Analytics),
          );
        case 'notArray':
          return tPendingTranslation(
            'JSON must be an array of stages.',
            'Validation error when journey stages JSON root is not an array',
            translationKey('Error.JourneyJsonNotArray', TranslationNamespace.Analytics),
          );
        case 'invalidStage':
          return tPendingTranslation(
            'Each stage must include stage_index and a nodes array with node_name values.',
            'Validation error when a journey stage object has the wrong shape',
            translationKey('Error.JourneyJsonInvalidStage', TranslationNamespace.Analytics),
          );
        case 'stageCount':
          return tPendingTranslation(
            'A journey must have between 2 and 10 stages.',
            'Validation error when journey stages JSON has too few or too many stages',
            translationKey('Error.JourneyJsonStageCount', TranslationNamespace.Analytics),
          );
        case 'stageIndex':
          return tPendingTranslation(
            'stage_index values must be the integers 1 through the number of stages, with no gaps or duplicates.',
            'Validation error when journey stage_index values are not the integers 1 through N',
            translationKey('Error.JourneyJsonStageIndex', TranslationNamespace.Analytics),
          );
        case 'emptyNodes':
          return tPendingTranslation(
            'Each stage must include at least one node.',
            'Validation error when a journey stage has an empty nodes array',
            translationKey('Error.JourneyJsonEmptyNodes', TranslationNamespace.Analytics),
          );
        case 'tooManyNodes':
          return tPendingTranslation(
            'Each stage can have at most 10 nodes.',
            'Validation error when a journey stage has more than 10 nodes',
            translationKey('Error.JourneyJsonTooManyNodes', TranslationNamespace.Analytics),
          );
        case 'nodeName':
          return translateNodeNameError(result.nameError, tPendingTranslation);
        case 'duplicateNode':
          return translateNodeNameError('duplicate', tPendingTranslation);
        default: {
          const exhaustive: never = result;
          return exhaustive;
        }
      }
    },
    [tPendingTranslation],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        onCancel();
      }
    },
    [onCancel],
  );

  const handleChange = useCallback((nextValue: string | undefined) => {
    setValue(nextValue ?? '');
    setError(null);
  }, []);

  const handleBlur = useCallback((nextValue: string | undefined) => {
    const formatted = prettyPrintJson(nextValue);
    setValue(formatted ?? nextValue ?? '');
  }, []);

  const handleConfirm = useCallback(() => {
    const result = parseStagesJson(value);
    if (!result.ok) {
      setError(translateParseError(result));
      return;
    }
    onConfirm(result.stages);
  }, [onConfirm, translateParseError, value]);

  return (
    <Dialog
      open
      onOpenChange={handleOpenChange}
      size='Large'
      type='Default'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent className='width-full'>
        <DialogBody className='flex flex-col gap-y-small'>
          <DialogTitle className='text-heading-medium margin-none'>
            {tPendingTranslation(
              'JSON editor',
              'Label for the journey stages JSON editor',
              translationKey('Label.JsonEditor', TranslationNamespace.Analytics),
            )}
          </DialogTitle>
          <div
            className={`radius-medium clip stroke-standard ${
              error != null ? 'stroke-system-alert' : 'stroke-default'
            }`}>
            <CodeEditor
              value={value}
              onChange={handleChange}
              onBlur={handleBlur}
              formatOnBlur
              language={CodeEditorSupportedLanguages.Json}
              height='50vh'
              placeholder={JOURNEY_STAGES_JSON_EXAMPLE}
            />
          </div>
          {error != null && (
            <p className='text-body-small content-system-alert margin-none'>{error}</p>
          )}
        </DialogBody>
        <DialogFooter className='flex gap-x-small'>
          <Button
            size='Medium'
            variant='Emphasis'
            type='button'
            className='fill basis-0'
            onClick={handleConfirm}>
            {translate(translationKey('Action.Confirm', TranslationNamespace.Controls))}
          </Button>
          <Button
            size='Medium'
            variant='Standard'
            type='button'
            className='fill basis-0'
            onClick={onCancel}>
            {translate(translationKey('Action.Cancel', TranslationNamespace.Controls))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const JourneyStagesJsonEditorDialog: FC<JourneyStagesJsonEditorDialogProps> = ({
  open,
  ...contentProps
}) => {
  if (!open) {
    return null;
  }

  return <JourneyStagesJsonEditorDialogContent {...contentProps} />;
};

export default JourneyStagesJsonEditorDialog;
