'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { EditorProps, Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useTheme } from '@rbx/ui';
import useCodeEditorStyles from './CodeEditor.styles';
import type CodeEditorSupportedLanguages from './CodeEditorSupportedLanguages';
import { getEditorOptions } from './editorOptions';
import { DynamicCodeEditor, MonacoLoading } from './Monaco';
import { scheduleEditorFontRemeasure } from './remeasureEditorFonts';
import { registerThemes, useEditorTheme } from './themes/registerThemes';
import useFirstTimeDebounce from './useFirstTimeDebounce';

type CodeEditorProps = {
  value?: string;
  onChange?: (value: string | undefined) => void;
  onBlur?: (value: string | undefined) => void;
  className?: string;
  height?: string;
  language?: CodeEditorSupportedLanguages;
  placeholder?: string;
  formatOnBlur?: boolean;
  readOnly?: boolean;
  isInDiffContext?: boolean;
};

const getInitialHeight = (height: string | undefined) => {
  if (height === 'auto') {
    return '0';
  }
  if (height === '100%') {
    return '100%';
  }
  return height;
};

const CodeEditor = ({
  value,
  onChange,
  onBlur,
  className,
  height,
  language,
  placeholder,
  formatOnBlur,
  readOnly = false,
  isInDiffContext = false,
}: CodeEditorProps) => {
  const { classes, cx } = useCodeEditorStyles();
  const theme = useTheme();
  const editorTheme = useEditorTheme(isInDiffContext ? 'diff' : 'editor');

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const ignoreEventRef = useRef(false);

  const [isLoading, setIsLoading] = useState(true);
  const [currentHeight, setCurrentHeight] = useState<string | undefined>(getInitialHeight(height));
  // Callers such as the remote-configs JSON dialog update `value` only on blur,
  // so emptiness has to follow the editor model while the user is typing.
  const [isEditorEmpty, setIsEditorEmpty] = useState(() => (value ?? '') === '');
  const [placeholderLayout, setPlaceholderLayout] = useState<{
    contentLeft: number;
    width: number;
    top: number;
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
  } | null>(null);
  const autoHeight = height === 'auto';
  const fillHeight = height === '100%';
  /** To fill the position:relative container, we need height: 100% all the way down */
  const fillHeightStyle = fillHeight ? { height: '100%' } : {};
  const showPlaceholder = Boolean(placeholder) && isEditorEmpty;

  const editorOptions: EditorProps['options'] = useMemo(() => {
    return getEditorOptions(theme, readOnly, autoHeight);
  }, [readOnly, theme, autoHeight]);

  const handleEditorBeforeMount = useCallback(
    (monacoInstance: Monaco) => {
      registerThemes(monacoInstance, theme);
    },
    [theme],
  );

  const updateHeight = useCallback(() => {
    if (!autoHeight || !editorRef.current || !containerRef.current) {
      return;
    }

    const editor = editorRef.current;
    const container = containerRef.current;
    const contentHeight = editor.getContentHeight();

    try {
      ignoreEventRef.current = true;
      container.style.height = `${contentHeight}px`;
      setCurrentHeight(`${contentHeight}px`);
      setIsLoading(false);
    } finally {
      ignoreEventRef.current = false;
    }
  }, [autoHeight]);

  const firstTimeDebouncedUpdateHeight = useFirstTimeDebounce(updateHeight, 300);

  const handleBlur = useCallback(
    (editorInstance: editor.IStandaloneCodeEditor) => {
      if (formatOnBlur) {
        void editorInstance.getAction('editor.action.formatDocument')?.run();
      }
      onBlur?.(editorInstance.getValue());
    },
    [formatOnBlur, onBlur],
  );

  const handleEditorOnMount = useCallback(
    (editorInstance: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      editorRef.current = editorInstance;
      scheduleEditorFontRemeasure(editorInstance, monaco);
      const syncEditorEmpty = () => {
        setIsEditorEmpty((editorInstance.getModel()?.getValueLength() ?? 0) === 0);
      };
      const syncPlaceholderLayout = () => {
        const layoutInfo = editorInstance.getLayoutInfo();
        setPlaceholderLayout({
          contentLeft: layoutInfo.contentLeft,
          width: Math.max(0, layoutInfo.contentWidth - layoutInfo.verticalScrollbarWidth),
          top: editorInstance.getTopForLineNumber(0),
          fontFamily: editorInstance.getOption(monaco.editor.EditorOption.fontFamily),
          fontSize: editorInstance.getOption(monaco.editor.EditorOption.fontSize),
          lineHeight: editorInstance.getOption(monaco.editor.EditorOption.lineHeight),
        });
      };
      syncEditorEmpty();
      syncPlaceholderLayout();
      editorInstance.onDidChangeModelContent(syncEditorEmpty);
      editorInstance.onDidLayoutChange(syncPlaceholderLayout);
      editorInstance.onDidBlurEditorText(() => {
        handleBlur(editorInstance);
      });

      if (autoHeight) {
        const updateHeightOnChange = () => {
          if (!ignoreEventRef.current) {
            firstTimeDebouncedUpdateHeight();
          }
        };
        editorInstance.onDidContentSizeChange(updateHeightOnChange);
        firstTimeDebouncedUpdateHeight();
      } else {
        setIsLoading(false);
      }
    },
    [autoHeight, firstTimeDebouncedUpdateHeight, handleBlur],
  );

  // Force a re-render when the theme changes
  const forceRenderKey = useMemo(() => {
    return `${theme.palette.mode}-${editorTheme}`;
  }, [theme.palette.mode, editorTheme]);

  return (
    <div ref={containerRef} style={{ position: 'relative', ...fillHeightStyle }}>
      {isLoading && <MonacoLoading />}
      {/* Hide editor until Monaco height is fully loaded to prevent height flickering */}
      <div
        style={{
          opacity: isLoading ? 0 : 1,
          transition: 'opacity 0.1s ease-in-out',
          ...fillHeightStyle,
        }}>
        <DynamicCodeEditor
          key={forceRenderKey}
          height={currentHeight}
          language={language}
          value={value}
          theme={editorTheme}
          onChange={onChange}
          options={editorOptions}
          className={cx(classes.editor, className)}
          beforeMount={handleEditorBeforeMount}
          onMount={handleEditorOnMount}
          loading={<MonacoLoading />}
        />
        {showPlaceholder && placeholderLayout != null ? (
          <div
            aria-hidden
            data-testid='code-editor-placeholder'
            className='absolute max-height-full clip pointer-events-none select-none'
            style={{
              top: placeholderLayout.top,
              left: placeholderLayout.contentLeft,
              width: placeholderLayout.width,
              opacity: 0.5,
              whiteSpace: 'pre-wrap',
              fontFamily: placeholderLayout.fontFamily,
              fontSize: placeholderLayout.fontSize,
              lineHeight: `${placeholderLayout.lineHeight}px`,
            }}>
            {placeholder}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default CodeEditor;
