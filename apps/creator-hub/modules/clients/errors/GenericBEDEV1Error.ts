export default class GenericBEDEV1Error extends Error {
  constructor(
    public code: number,
    public message = '',
  ) {
    super('Generic BEDEV1 Error');
  }
}
