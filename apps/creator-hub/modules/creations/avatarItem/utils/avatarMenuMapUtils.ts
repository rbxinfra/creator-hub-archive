import type { AvatarItemDropdown } from '../constants/avatarItemConstants';

export const isValidIndex = (
  index: number | undefined,
  array: AvatarItemDropdown[] | undefined,
): boolean => {
  return array !== undefined && index !== undefined && index > 0 && index < array.length;
};
