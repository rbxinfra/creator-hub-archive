import { autocompleteClasses, makeStyles } from '@rbx/ui';

const useTargetPartSearchStyles = makeStyles()(() => ({
  // The user row forms a group without a heading, so it lines up with the headings instead of indenting
  universeCreatorListbox: {
    [`& .${autocompleteClasses.groupLabel}:empty`]: {
      display: 'none',
    },
    [`& .${autocompleteClasses.groupLabel}:empty + .${autocompleteClasses.groupUl} .${autocompleteClasses.option}`]:
      {
        paddingLeft: 16,
      },
  },
}));

export default useTargetPartSearchStyles;
