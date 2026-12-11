import {
  FoundationLikeMultiSelectMenu as CoreMenu,
  FoundationLikeMultiSelectMenuItem as CoreMenuItem,
  FoundationLikeMultiSelectMenuSection as CoreMenuSection,
  FoundationLikeMultiSelectMenuSeparator as CoreMenuSeparator,
  type TFoundationLikeMultiSelectMenuItemProps as TMenuItemProps,
  type TFoundationLikeMultiSelectMenuProps as TMenuProps,
  type TFoundationLikeMultiSelectMenuSectionProps as TMenuSectionProps,
  type TFoundationLikeMultiSelectMenuSeparatorProps as TMenuSeparatorProps,
} from '@rbx/creator-analytics/core';

export const Menu = (props: TMenuProps) => <CoreMenu {...props} />;
export const MenuSection = (props: TMenuSectionProps) => <CoreMenuSection {...props} />;
export const MenuSeparator = (props: TMenuSeparatorProps) => <CoreMenuSeparator {...props} />;
export const MenuItem = (props: TMenuItemProps) => <CoreMenuItem {...props} />;

export type { TMenuItemProps, TMenuProps, TMenuSectionProps, TMenuSeparatorProps };
