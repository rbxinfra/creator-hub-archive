import {
  BlockIcon,
  CancelPresentationIcon,
  MonetizationOnIcon,
  StorefrontIcon,
  WarningIcon,
} from '@rbx/ui';

export type DeactivateDisclaimerItem = {
  IconComponent: typeof WarningIcon;
  id: string;
};

export const deactivateDisclaimerContent: DeactivateDisclaimerItem[] = [
  {
    IconComponent: BlockIcon,
    id: 'inaccessible',
  },
  {
    IconComponent: CancelPresentationIcon,
    id: 'experiences',
  },
  {
    IconComponent: StorefrontIcon,
    id: 'items',
  },
  {
    IconComponent: WarningIcon,
    id: 'irreversible',
  },
  {
    IconComponent: MonetizationOnIcon,
    id: 'funds',
  },
];
