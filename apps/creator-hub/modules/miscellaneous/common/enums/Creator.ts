/**
 * The account you act as: a user or a group. Workspaces, the account switcher, experience owners,
 * payout recipients and license owners are all accounts, so they can never be an experience.
 *
 * For who owns an asset, use `AssetCreator`, which adds `Experience`.
 */
enum Creator {
  User = 'User',
  Group = 'Group',
}

export default Creator;
