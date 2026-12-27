import type { SelectGracePeriodValues } from '@rbx/client-creator-transparency-service/v1';
import type { CreatorAcknowledgment } from '@modules/clients/creatorTransparency';

const toLogTimestamp = (value: Date | undefined): string | undefined => {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    return undefined;
  }
  return value.toISOString();
};

const getSelectEvictionLogParameters = (
  acknowledgment: CreatorAcknowledgment,
  values: SelectGracePeriodValues,
): Record<string, string> => {
  const createdAt = toLogTimestamp(acknowledgment.createdAt);
  const expiresAt = toLogTimestamp(acknowledgment.expiresAt);

  const rec: Record<string, string> = {};
  if (acknowledgment.id) {
    rec.acknowledgmentId = acknowledgment.id;
  }
  if (createdAt) {
    rec.createdAt = createdAt;
  }
  if (expiresAt) {
    rec.expiresAt = expiresAt;
  }
  if (values.decisionEventId) {
    rec.decisionEventId = values.decisionEventId;
  }
  if (acknowledgment.universeId) {
    rec.universeId = acknowledgment.universeId.toString();
  }
  return rec;
};

export default getSelectEvictionLogParameters;
