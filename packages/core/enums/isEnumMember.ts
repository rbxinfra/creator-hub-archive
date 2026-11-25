/**
 * Whether a plain string or number is one of the given enum members, narrowing it to that enum.
 * Values from the DOM and APIs (`event.key`, `response.status`) are plain strings and numbers, so
 * comparing them with an enum member directly is an unsafe enum comparison.
 *
 * String values only accept string enum members and numbers only numeric ones.
 *
 * @example
 *   if (isEnumMember(event.key, Key.Enter, Key.Space)) {
 *     submit();
 *   }
 *   if (isEnumMember(response.status, StatusCodes.OK, StatusCodes.ACCEPTED)) {
 *     resolve();
 *   }
 */
function isEnumMember<T extends string>(
  value: string | null | undefined,
  ...members: T[]
): value is T;
function isEnumMember<T extends number>(
  value: number | null | undefined,
  ...members: T[]
): value is T;
function isEnumMember(
  value: string | number | null | undefined,
  ...members: (string | number)[]
): boolean {
  return value !== undefined && value !== null && members.includes(value);
}

export default isEnumMember;
