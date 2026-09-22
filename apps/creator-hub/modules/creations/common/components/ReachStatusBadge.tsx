import type { FunctionComponent } from 'react';
import type { UniverseModelReachStatus } from '@rbx/client-universes-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import type { TBadgeVariant } from '@rbx/foundation-ui';
import { Badge, badgeVariants } from '@rbx/foundation-ui';

export type ReachStatus = UniverseModelReachStatus;

const isBadgeVariant = (variant: string): variant is TBadgeVariant =>
  badgeVariants.some((badgeVariant) => badgeVariant === variant);

export function isReachStatusReady(
  reachStatus: UniverseModelReachStatus | null | undefined,
): reachStatus is UniverseModelReachStatus & {
  iconName: string;
  variant: string;
  translatedStatus: string;
} {
  return !!reachStatus?.iconName && !!reachStatus.variant && !!reachStatus.translatedStatus;
}

export interface ReachStatusBadgeProps {
  reachStatus: UniverseModelReachStatus | null | undefined;
}

const ReachStatusBadge: FunctionComponent<ReachStatusBadgeProps> = ({ reachStatus }) => {
  if (!isReachStatusReady(reachStatus)) {
    return null;
  }

  const { iconName, variant, translatedStatus } = reachStatus;

  return (
    <Badge
      label={translatedStatus}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- server returns a Foundation icon class name
      icon={iconName as TTailwindIconClass}
      variant={isBadgeVariant(variant) ? variant : undefined}
    />
  );
};

export default ReachStatusBadge;
