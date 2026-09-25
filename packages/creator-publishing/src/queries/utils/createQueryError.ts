type TResponseStatus = Pick<Response, 'status'>;

const createQueryError = (
  message: string,
  cause: unknown,
  response?: TResponseStatus,
): Error & { status?: number } =>
  Object.assign(new Error(message, { cause }), response && { status: response.status });

export default createQueryError;
