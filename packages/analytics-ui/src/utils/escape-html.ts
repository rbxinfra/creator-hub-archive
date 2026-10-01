type GenericFunction<Args extends unknown[], ReturnType> = (...args: Args) => ReturnType;

const HtmlEntityByCharacter: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
};
const HtmlSpecialCharacterPattern = /[&<>"']/g;

// Tooltips and data labels escape every value they format, so this makes one pass, not five.
export const escapeHtmlString = (str: string): string =>
  str.replaceAll(
    HtmlSpecialCharacterPattern,
    (character) => HtmlEntityByCharacter[character] ?? character,
  );

export const escapeHtmlFn = <Args extends unknown[]>(
  fn: GenericFunction<Args, string>,
): GenericFunction<Args, string> => {
  return function escape(...args: Args): string {
    const result = fn(...args);
    return escapeHtmlString(result);
  };
};
