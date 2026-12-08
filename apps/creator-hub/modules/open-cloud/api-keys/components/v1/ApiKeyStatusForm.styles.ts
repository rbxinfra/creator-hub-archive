import { makeStyles } from '@rbx/ui';

const useApiKeyStatusFormStyles = makeStyles()((theme) => ({
  chip: {
    margin: '4px 4px 4px 0px',
  },

  label: {
    marginTop: 8,
  },

  active: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.success.main,
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    borderColor: theme.palette.success.main,
  },

  inactive: {
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    color: theme.palette.error.main,
    // oxlint-disable-next-line typescript/no-deprecated -- legacy palette; deferred to the systematic Foundation color migration
    borderColor: theme.palette.error.main,
  },
}));

export default useApiKeyStatusFormStyles;
