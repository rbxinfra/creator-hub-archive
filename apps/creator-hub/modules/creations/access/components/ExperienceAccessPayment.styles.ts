import { makeStyles } from '@rbx/ui';

const useExperienceAccessPaymentFormStyles = makeStyles()((theme) => ({
  background: {
    backgroundColor: theme.palette.surface[200],
    marginTop: 16,
    borderRadius: 8,
  },

  textField: {
    padding: 24,
  },

  paidAccessPriceField: {
    width: '100%',
    maxWidth: 432,
  },

  marketFeeTypography: {
    color: theme.palette.content.standard,
    paddingLeft: 24,
    paddingBottom: 24,
    paddingRight: 24,
  },

  earningFeeTypography: {
    color: theme.palette.content.standard,
    paddingLeft: 24,
    paddingBottom: 24,
    paddingRight: 24,
  },

  demoModeContainer: {
    padding: '8px 24px 16px',
  },

  errorMessageStyles: {
    width: '100%',
    marginTop: 4,
    paddingLeft: 14,
    paddingRight: 14,
    color: theme.palette.content.alert.important,
    fontWeight: 'bold',
    fontSize: 12,
  },

  switchStyle: {
    paddingLeft: 10,
  },
}));

export default useExperienceAccessPaymentFormStyles;
