import type { FC, ReactNode } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import CodeEditor from '@modules/charts-generic/components/CodeEditors/CodeEditor';
import CodeEditorSupportedLanguages from '@modules/charts-generic/components/CodeEditors/CodeEditorSupportedLanguages';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const EditorHeight = '560px';

type ComputeFunctionCodePaneProps = {
  code: string;
  fileName: string;
  onChange: (code: string) => void;
  /** Blocks edits, e.g. while a save is uploading the current code. */
  isReadOnly?: boolean;
  error?: string;
  /** Extra header controls, e.g. the script upload button or Save. */
  actions?: ReactNode;
  /** Shown under the editor, e.g. a save error. */
  notice?: ReactNode;
};

const ComputeFunctionCodePane: FC<ComputeFunctionCodePaneProps> = ({
  code,
  fileName,
  onChange,
  isReadOnly = false,
  error,
  actions,
  notice,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <section className='flex flex-col gap-medium padding-large radius-large stroke-thin stroke-default min-width-0'>
      <div className='flex items-center justify-between gap-medium'>
        <div className='flex flex-col'>
          <h2 className='text-heading-small margin-none'>
            {tPendingTranslation(
              'Code',
              'Heading for the pane showing the compute function Luau source code',
              translationKey('Heading.Code', TranslationNamespace.ComputeFunctions),
            )}
          </h2>
          <span className='text-body-small content-muted'>{fileName}</span>
        </div>
        {actions && <div className='flex gap-small'>{actions}</div>}
      </div>
      <div className='radius-small stroke-thin stroke-default clip'>
        <CodeEditor
          value={code}
          onChange={(value) => onChange(value ?? '')}
          language={CodeEditorSupportedLanguages.Lua}
          readOnly={isReadOnly}
          height={EditorHeight}
          placeholder={tPendingTranslation(
            '-- Write your Luau code here',
            'Placeholder shown in the empty compute function code editor; starts with a Luau comment marker',
            translationKey('Placeholder.Code', TranslationNamespace.ComputeFunctions),
          )}
        />
      </div>
      {error && <span className='text-body-small content-system-alert'>{error}</span>}
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass an Alert element, never text */}
      {notice}
    </section>
  );
};

export default ComputeFunctionCodePane;
