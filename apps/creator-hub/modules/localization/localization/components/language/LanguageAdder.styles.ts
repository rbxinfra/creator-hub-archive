import { makeStyles } from '@rbx/ui';

const useLanguageAdderStyles = makeStyles()((theme) => ({
  grid: {
    marginTop: theme.spacing(2),
  },

  placeholder: {
    marginTop: theme.spacing(1),
    opacity: 0,
  },

  successText: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.success.main,
  },

  notSupportedText: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.secondary,
  },
}));

export default useLanguageAdderStyles;
