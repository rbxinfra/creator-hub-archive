'use client';

import dynamic from 'next/dynamic';
import { CircularProgress } from '@rbx/ui';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';

// NOTE(shumingxu, 2025-04-29): 0.52 has bug with unmounting diff editor. See https://github.com/microsoft/monaco-editor/issues/4779
// Served from the vendored copy in public/assets/monaco/; read docs/MONACO.md before upgrading
// and keep this version in sync with the `monaco-editor` pin in package.json.
export const MONACO_VERSION = '0.49.0';

let monacoImportPromise: Promise<typeof import('@monaco-editor/react')> | undefined;

// Both editor components and inline highlighting use the same lazy setup.
export const importMonaco = () => {
  monacoImportPromise ??= import('@monaco-editor/react').then(async (mod) => {
    const { loader } = mod;
    loader.config({
      paths: {
        vs: `${process.env.assetPathPrefix}/monaco/${MONACO_VERSION}/vs`,
      },
    });

    const monaco = await loader.init();
    // We need to set up custom JSON tokenizer because the default one is not tokenizing on colorizeElement.
    // This is needed for CodeColumnCell to work. Before removing this, make sure CodeColumnCell is highlighting json correctly.
    // See https://github.com/microsoft/monaco-editor/issues/3105
    monaco.languages.json.jsonDefaults.setModeConfiguration({ tokens: false });

    // Set up JSON tokens provider
    monaco.languages.setMonarchTokensProvider('json', {
      defaultToken: '',
      tokenPostfix: '.json',

      keywords: ['true', 'false', 'null'],
      symbols: /[{}[\],:]/,
      escapes: /\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4})/,

      brackets: [
        { open: '{', close: '}', token: 'delimiter.curly' },
        { open: '[', close: ']', token: 'delimiter.bracket' },
        { open: '(', close: ')', token: 'delimiter.parenthesis' },
      ],
      autoClosingPairs: [
        { open: '{', close: '}' },
        { open: '[', close: ']' },
        { open: '(', close: ')' },
      ],

      tokenizer: {
        root: [
          { include: '@whitespace' },
          { include: '@numbers' },
          { include: '@strings' },

          [/[,:]/, 'delimiter'],
          [/[[\]]/, 'delimiter.bracket'],
          [/[{}]/, 'delimiter.curly'],

          [/@symbols/, { cases: { '@keywords': 'keyword', '@default': '' } }],
        ],

        strings: [
          [/"([^"\\]|\\.)*$/, 'string.invalid'],
          [/"/, { token: 'string.key', next: '@stringKey' }],
        ],

        stringKey: [
          [/[^\\"]+/, 'string.key'],
          [/@escapes/, 'string.escape'],
          [/\\./, 'string.escape.invalid'],
          [/"/, { token: 'string.key', next: '@afterKey' }],
        ],

        afterKey: [{ include: '@whitespace' }, [/:/, { token: 'delimiter', next: '@value' }]],

        stringValueStart: [
          [/"([^"\\]|\\.)*$/, 'string.invalid'],
          [/"/, { token: 'string.value', next: '@stringValue' }],
        ],

        stringValue: [
          [/[^\\"]+/, 'string.value'],
          [/@escapes/, 'string.escape'],
          [/\\./, 'string.escape.invalid'],
          [/"/, { token: 'string.value', next: '@pop' }],
        ],

        value: [
          { include: '@whitespace' },
          [/[{}]/, { token: 'delimiter.curly', next: '@root' }],
          [/[[\]]/, { token: 'delimiter.bracket', next: '@root' }],
          [/,/, { token: 'delimiter', next: '@root' }],
          { include: '@numbers' },
          { include: '@stringValueStart' },
          // identifiers and keywords
          [
            /#?[a-z_$][\w$]*/,
            {
              cases: {
                '@keywords': 'keyword',
                '@default': 'identifier',
              },
            },
          ],
        ],

        whitespace: [[/[ \t\r\n]+/, '']],

        numbers: [[/-?\d+/, 'number']],
      },
    });
    return mod;
  });
  return monacoImportPromise;
};

export const MonacoLoading = () => (
  <EmptyGrid>
    <CircularProgress />
  </EmptyGrid>
);

export const DynamicCodeEditor = dynamic(importMonaco, {
  ssr: false,
  loading: () => <MonacoLoading />,
});

export const DynamicDiffEditor = dynamic(() => importMonaco().then((mod) => mod.DiffEditor), {
  ssr: false,
  loading: () => <MonacoLoading />,
});
