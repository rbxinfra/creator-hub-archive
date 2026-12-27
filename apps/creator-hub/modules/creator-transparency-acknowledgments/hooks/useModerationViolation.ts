import { useQuery } from '@tanstack/react-query';
import moderationPortalClient from '@modules/clients/moderationPortal';

export const getModerationViolationQueryKey = (userId: number | undefined, violationId: string) =>
  ['moderationPortal', 'violation', userId, violationId] as const;

const useModerationViolation = (userId: number | undefined, violationId: string) =>
  useQuery({
    queryKey: getModerationViolationQueryKey(userId, violationId),
    queryFn: () => moderationPortalClient.getViolation(String(userId), violationId),
    enabled: userId !== undefined && violationId !== '',
  });

export default useModerationViolation;
