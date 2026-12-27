import { makeStyles } from '@rbx/ui';

const useBasicLayoutStyles = makeStyles()(() => ({
  root: {
    // Same toolbar overlap as `CreatorHubLayout`: only `main` scrolls, so mobile toolbars never hide.
    height: '100vh',
    '@supports (height: 100dvh)': {
      height: '100dvh',
    },
  },

  main: {
    width: '100%',
    height: '100%',
    overflow: 'scroll',
  },

  content: {
    flex: 1,
    maxWidth: '1920px',
  },

  footer: {
    flex: 0,
  },
}));

export default useBasicLayoutStyles;
