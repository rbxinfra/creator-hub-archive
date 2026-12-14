// `E` because `U` is the user target
const universeCreatorTargetPrefix = 'E';
const universeCreatorTargetRegex = /^E([1-9][0-9]*)$/;

/**
 * Reads the universe ID from an `E<universeId>` creator target.
 * @param creatorTarget a creator target value such as `U`, `G123` or `E123`
 * @returns the universe ID in canonical digits, or undefined if the value is not a universe creator target
 */
export const getCreatorTargetUniverseId = (creatorTarget: string): string | undefined => {
  const universeId = universeCreatorTargetRegex.exec(creatorTarget)?.[1];
  return universeId !== undefined && Number.isSafeInteger(Number(universeId))
    ? universeId
    : undefined;
};

/**
 * Builds the creator target that limits a creator scope to one universe.
 * @param universeId the universe ID
 * @returns the `E<universeId>` creator target
 */
export const toUniverseCreatorTarget = (universeId: number | string): string =>
  `${universeCreatorTargetPrefix}${universeId}`;
