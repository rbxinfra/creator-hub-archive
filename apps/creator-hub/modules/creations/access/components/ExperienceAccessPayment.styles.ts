import { makeStyles } from '@rbx/ui';

const useExperienceAccessPaymentFormStyles = makeStyles()((theme) => ({
  background: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    backgroundColor: theme.palette.background.paper,
    marginTop: 16,
    borderRadius: 4,
  },

  textField: {
    padding: 24,
  },

  marketFeeTypography: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.primary,
    paddingLeft: 24,
    paddingBottom: 24,
    paddingRight: 24,
  },

  earningFeeTypography: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.text.primary,
    paddingLeft: 24,
    paddingBottom: 24,
    paddingRight: 24,
  },

  errorMessageStyles: {
    width: '100%',
    marginTop: 4,
    paddingLeft: 14,
    paddingRight: 14,
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.error.main,
    fontWeight: 'bold',
    fontSize: 12,
  },

  switchStyle: {
    paddingLeft: 10,
  },
}));

export default useExperienceAccessPaymentFormStyles;
