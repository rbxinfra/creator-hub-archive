import { makeStyles } from '@rbx/ui';

const useReportDownloaderStyles = makeStyles()((theme) => ({
  descriptionText: {
    marginBottom: 20,
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.secondary,
  },

  downloadButton: {
    marginTop: 20,
    marginBottom: theme.spacing(1),
  },

  errorText: {
    paddingLeft: theme.spacing(2 / 3),
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.error.main,
  },

  translatorText: {
    marginBottom: 20,
  },

  loader: {
    marginLeft: theme.spacing(1 / 3),
  },
}));

export default useReportDownloaderStyles;
