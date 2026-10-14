import getResponseFromError from '@modules/clients/utils/getResponseFromError';

const isTicketTranslationAccessError = (error: unknown) => {
  const status = getResponseFromError(error)?.status;
  return status === 401 || status === 403 || status === 404;
};

export default isTicketTranslationAccessError;
