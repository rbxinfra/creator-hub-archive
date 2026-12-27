export const ARCHIVE_TOAST_LIFETIME_MS = 4200;
export const ARCHIVE_TOAST_CLASS =
  '!min-width-[fit-content] !gap-none [&_.text-caption-large]:text-body-medium';

export const getArchiveToastMessage = (
  translate: (key: string, args?: Record<string, string>) => string,
  archivedCount: number,
): string => {
  if (archivedCount === 1) {
    return translate('Message.SupportRequestArchived');
  }

  return translate('Message.SupportRequestsArchived', { count: String(archivedCount) });
};
