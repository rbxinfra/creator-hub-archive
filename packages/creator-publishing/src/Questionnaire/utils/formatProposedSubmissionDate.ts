/** Formats when the moderator proposed answers, e.g. "Nov 4, 3:05 pm UTC". */
const formatProposedSubmissionDate = (
  date: Date | null | undefined,
  locale: string | null | undefined,
): string =>
  date
    ? new Intl.DateTimeFormat(locale ?? undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC',
        timeZoneName: 'short',
      })
        .format(date)
        .replace(/\b(AM|PM)\b/, (period) => period.toLowerCase())
    : '';

export default formatProposedSubmissionDate;
