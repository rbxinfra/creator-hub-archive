import React from 'react';
import { StatusCodes } from '@rbx/core';
import { ErrorPage } from '@modules/miscellaneous/error';

const PermissionDeniedPage = () => {
  return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
};

export default PermissionDeniedPage;
