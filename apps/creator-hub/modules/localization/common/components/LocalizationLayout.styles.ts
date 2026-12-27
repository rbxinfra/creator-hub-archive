import { makeStyles } from '@rbx/ui';

const bodyMaxWidthByDesign = 1200;

const useLocalizationLayoutStyles = makeStyles()((theme) => ({
  body: {
    maxWidth: `${bodyMaxWidthByDesign}px`,
  },

  title: {
    marginBottom: theme.spacing(1),
    maxWidth: `${bodyMaxWidthByDesign}px`,
  },

  divider: {
    marginBottom: theme.spacing(2),
    maxWidth: `${bodyMaxWidthByDesign}px`,
  },

  hidden: {
    display: 'none',
  },
}));

export default useLocalizationLayoutStyles;
