import type { Group as TGroup } from '@rbx/client-creator-home-api/v1';

const isCachedGroup = (value: unknown): value is TGroup =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'number' &&
  'name' in value &&
  typeof value.name === 'string' &&
  'roleSetName' in value &&
  typeof value.roleSetName === 'string';

/**
 * Checks that a value read back from local storage is a list of groups.
 *
 * Only `id`, `name`, and `roleSetName` are validated, since those are what identify and display a
 * group. `createdAt` is not checked: JSON serialization turns the `Date` into an ISO string, so a
 * cached group never holds a real `Date` there.
 */
const isCachedGroupList = (value: unknown): value is TGroup[] =>
  Array.isArray(value) && value.every((item) => isCachedGroup(item));

export default isCachedGroupList;
