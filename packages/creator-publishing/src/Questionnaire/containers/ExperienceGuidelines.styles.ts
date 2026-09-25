import { makeStyles } from '@rbx/ui';

const fullWidthHeight = {
  width: '100%',
  height: '100%',
};

const useExperienceGuidelinesStyles = makeStyles()((theme) => ({
  mainGrid: {
    ...fullWidthHeight,
    maxWidth: '700px',
    minWidth: 0,
    marginTop: theme.spacing(1),
    display: 'flex',
    flexDirection: 'column',
  },

  sectionLabel: {
    fontWeight: 'bold',
    marginBottom: theme.spacing(1),
  },

  tooltipIcon: {
    marginLeft: '8px',
    flexShrink: 0,
  },
}));

export default useExperienceGuidelinesStyles;
