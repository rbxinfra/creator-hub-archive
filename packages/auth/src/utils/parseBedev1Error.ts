type TErrorType = {
  errors: {
    code: number;
    message: string;
    userFacingMessage: string;
  }[];
};

type TBedev1Error = {
  code: number;
  message: string;
};

const parseBedev1Error = async (response: Response): Promise<TBedev1Error | null> => {
  try {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON error body; a malformed one throws below and returns null
    const responseBody = (await response.json()) as TErrorType;
    const [error] = responseBody.errors;
    if (error) {
      return { code: error.code, message: error.message };
    }
    return null;
  } catch {
    return null;
  }
};

export default parseBedev1Error;
