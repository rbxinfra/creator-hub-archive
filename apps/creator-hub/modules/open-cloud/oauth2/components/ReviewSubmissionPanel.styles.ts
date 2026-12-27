import { makeStyles } from '@rbx/ui';

const useReviewSubmissionPanelStyles = makeStyles()((theme) => ({
  body: {
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(0.5),
  },

  textfield: {
    maxWidth: 750,
    margin: `${theme.spacing(2)} 0`,
  },
}));

export default useReviewSubmissionPanelStyles;
