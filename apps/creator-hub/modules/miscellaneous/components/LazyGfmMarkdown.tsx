import type { FunctionComponent } from 'react';
import { createContext, useContext } from 'react';
import type { DynamicOptionsLoadingProps } from 'next/dynamic';
import dynamic from 'next/dynamic';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import TranslationNamespace from '../localization/enums/TranslationNamespace';

// next/dynamic passes loading state, but not the rendered component's props.
const MarkdownTextContext = createContext('');

const MarkdownFallback: FunctionComponent<DynamicOptionsLoadingProps> = ({ error, retry }) => {
  const text = useContext(MarkdownTextContext);
  const { translateWithNamespace } = useTranslation();

  return (
    <>
      <p className='[white-space:pre-wrap] [overflow-wrap:anywhere]' aria-busy={!error}>
        {text}
      </p>
      {error && retry && (
        <Button size='Small' variant='Standard' onClick={retry}>
          {translateWithNamespace(TranslationNamespace.Error, 'Action.FailedToLoadPage')}
        </Button>
      )}
    </>
  );
};

const GfmMarkdown = dynamic(() => import('./GfmMarkdown'), {
  loading: (props) => <MarkdownFallback {...props} />,
  ssr: false,
});

const LazyGfmMarkdown: FunctionComponent<{ children: string }> = ({ children }) => (
  <MarkdownTextContext.Provider value={children}>
    <GfmMarkdown>{children}</GfmMarkdown>
  </MarkdownTextContext.Provider>
);

export default LazyGfmMarkdown;
