import type { FunctionComponent } from 'react';
import React from 'react';
import { Typography } from '@rbx/ui';
import useErrorStyles from './Error.styles';

const ErrorMessage: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const {
    classes: { errorStyle },
  } = useErrorStyles();
  return (
    <Typography className={errorStyle} component='div' color='error'>
      {children}
    </Typography>
  );
};

export default ErrorMessage;
