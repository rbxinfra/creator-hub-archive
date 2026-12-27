/** Thrown when every publishing section is forbidden, so the page can show access denied. */
export class PublishingAccessDeniedError extends Error {
  constructor() {
    super('The user does not have permission to view publishing.');
    this.name = 'PublishingAccessDeniedError';
  }
}
