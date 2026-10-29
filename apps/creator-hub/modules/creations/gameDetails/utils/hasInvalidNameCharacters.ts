// Mirrors experience-branding's NameCharacterRules with the default NameBlockedCharacters and
// BlockEmojiInNames settings. Keep both in sync: the server list is reloadable through Obelix.
// The combining marks (keycap, VS-16) lead the class so no-misleading-character-class passes.
const InvalidNameCharacterPattern =
  /[\u20E3\uFE0F[\](){}<>$\uFF3B\uFF3D\uFF08\uFF09\uFF5B\uFF5D\uFF1C\uFF1E\uFF04\uFE59-\uFE5C\uFE64\uFE65\uFE69\u231A\u231B\u23E9-\u23EC\u23F0\u23F3\u25FD\u25FE\u2614\u2615\u2648-\u2653\u267F\u2693\u26A1\u26AA\u26AB\u26BD\u26BE\u26C4\u26C5\u26CE\u26D4\u26EA\u26F2\u26F3\u26F5\u26FA\u26FD\u2705\u270A\u270B\u2728\u274C\u274E\u2753-\u2755\u2757\u2795-\u2797\u27B0\u27BF\u2B1B\u2B1C\u2B50\u2B55\u{1F000}-\u{1FAFF}]/u;

const hasInvalidNameCharacters = (name?: string): boolean =>
  InvalidNameCharacterPattern.test(name ?? '');

export default hasInvalidNameCharacters;
