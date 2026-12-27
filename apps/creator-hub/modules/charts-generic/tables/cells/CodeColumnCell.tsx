'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { TTheme } from '@rbx/ui';
import { ErrorOutlineOutlinedIcon, makeStyles, Tooltip, useTheme, WarningIcon } from '@rbx/ui';
import { Flex } from '@modules/miscellaneous/components/Flex';
import type CodeEditorSupportedLanguages from '../../components/CodeEditors/CodeEditorSupportedLanguages';
import { importMonaco } from '../../components/CodeEditors/Monaco';
import { registerThemes, useEditorTheme } from '../../components/CodeEditors/themes/registerThemes';
import logAnalyticsError from '../../utils/logAnalyticsError';

type CodeColumnCellProps = {
  value: string;
  language?: CodeEditorSupportedLanguages;
  useMonoFont?: boolean;
  tooltip?: { message?: string; severity: 'error' | 'warning' };
};

const useStyles = makeStyles()((theme: TTheme) => ({
  code: {
    fontFamily: theme.typography.code.fontFamily,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 3,
    // oxlint-disable-next-line typescript/no-deprecated -- Required by the existing -webkit-line-clamp styling.
    WebkitBoxOrient: 'vertical',
  },
  monoFont: {
    fontFamily: theme.typography.code.fontFamily,
  },
}));

const FormatWithMonaco = ({
  value,
  language,
}: {
  value: string;
  language: CodeEditorSupportedLanguages;
}) => {
  const theme = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const { classes } = useStyles();

  const editorTheme = useEditorTheme();

  useEffect(() => {
    importMonaco()
      .then(async ({ loader }) => {
        const monaco = await loader.init();
        if (ref.current) {
          registerThemes(monaco, theme);
          void monaco.editor.colorizeElement(ref.current, {
            theme: editorTheme,
          });
        }
      })
      .catch(logAnalyticsError);
  }, [editorTheme, theme, value]);

  return (
    <div ref={ref} data-lang={language} className={classes.code}>
      {value}
    </div>
  );
};

const FormatWithPlainText = ({ value, useMonoFont }: { value: string; useMonoFont?: boolean }) => {
  const { classes } = useStyles();
  return <span className={useMonoFont ? classes.monoFont : ''}>{value}</span>;
};

const CodeColumnCell = ({ value, language, useMonoFont, tooltip }: CodeColumnCellProps) => {
  const content = useMemo(() => {
    if (language) {
      return <FormatWithMonaco value={value} language={language} />;
    }
    return <FormatWithPlainText value={value} useMonoFont={useMonoFont} />;
  }, [language, value, useMonoFont]);
  const icon = useMemo(() => {
    const severity = tooltip?.severity;
    if (!severity) {
      return undefined;
    }
    switch (severity) {
      case 'error':
        return <ErrorOutlineOutlinedIcon color='error' fontSize='small' />;
      case 'warning':
        return <WarningIcon color='warning' fontSize='small' />;
      default: {
        const exhaustiveCheck: never = severity;
        throw new Error(`Unhandled severity: ${String(exhaustiveCheck)}`);
      }
    }
  }, [tooltip]);

  return (
    <Flex alignItems='center' gap={8}>
      <span>{content}</span>
      {tooltip && icon ? (
        <Tooltip
          title={tooltip.message}
          placement='bottom'
          arrow
          enterTouchDelay={0}
          leaveTouchDelay={3000}>
          {icon}
        </Tooltip>
      ) : null}
    </Flex>
  );
};

export default CodeColumnCell;
