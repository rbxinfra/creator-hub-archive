import type { FunctionComponent } from 'react';
import type { UniverseModelReachStatus } from '@rbx/client-universes-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import type { TBadgeVariant } from '@rbx/foundation-ui';
import { Badge, badgeVariants } from '@rbx/foundation-ui';

export type ReachStatus = UniverseModelReachStatus;

const isBadgeVariant = (variant: string): variant is TBadgeVariant =>
  badgeVariants.some((badgeVariant) => badgeVariant === variant);

// Tailwind only emits icon classes it finds as literals, so the server-driven icons must be listed here.
const reachStatusIcons = [
  'icon-filled-lock-closed',
  'icon-filled-triangle-exclamation',
  'icon-filled-globe-detailed',
] as const satisfies readonly TTailwindIconClass[];

const isReachStatusIcon = (iconName: string): iconName is (typeof reachStatusIcons)[number] =>
  reachStatusIcons.some((icon) => icon === iconName);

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
      icon={isReachStatusIcon(iconName) ? iconName : undefined}
      variant={isBadgeVariant(variant) ? variant : undefined}
    />
  );
};

export default ReachStatusBadge;
