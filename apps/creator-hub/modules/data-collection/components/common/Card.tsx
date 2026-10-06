import type { FunctionComponent } from 'react';
import React from 'react';
import type { TCardProps as TUICardProps } from '@rbx/ui';
import { makeStyles, Card as UICard } from '@rbx/ui';

type TCardProps = {
  classes?: Partial<{ root: string }>;
  variant?: TUICardProps['variant'];
};

const useStyles = makeStyles<TCardProps>()((theme, { variant }) => ({
  root: {
    // oxlint-disable-next-line typescript/no-deprecated -- pre-existing; moving to surface tokens is a visual change
    backgroundColor: variant !== 'outlined' ? theme.palette.background.paper : undefined,
    '&:hover': {
      // oxlint-disable-next-line typescript/no-deprecated -- pre-existing; moving to actionV2 tokens is a visual change
      border: variant === 'outlined' ? `1px solid ${theme.palette.action.active}` : undefined,
    },
  },
}));

const Card: FunctionComponent<React.PropsWithChildren<TCardProps>> = ({
  classes,
  variant,
  children,
}) => {
  const {
    classes: { root },

    cx,
  } = useStyles({ variant });
  return (
    <UICard classes={{ root: cx(root, classes?.root) }} variant={variant}>
      {children}
    </UICard>
  );
};

export default Card;
