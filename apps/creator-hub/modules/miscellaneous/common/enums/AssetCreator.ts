/**
 * Who owns an asset: the develop API's `creator.type`. An asset can be owned by a user, a group,
 * or an experience, in which case `creator.targetId` is the universe ID.
 *
 * Not the same as `Creator`, which is the account you act as. You can act as a user or a group,
 * but never as an experience, so use this enum wherever the value describes an asset's owner.
 */
enum AssetCreator {
  User = 'User',
  Group = 'Group',
  Experience = 'Experience',
}

export default AssetCreator;
