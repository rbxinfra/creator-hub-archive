/** Keep missing breakdown values after defined values in alphabetical order. */
const compareOptionalBreakdownValue = (a: string | undefined, b: string | undefined): number => {
  if (a === undefined && b === undefined) {
    return 0;
  }
  if (a === undefined) {
    return 1;
  }
  if (b === undefined) {
    return -1;
  }
  return a.localeCompare(b);
};

export default compareOptionalBreakdownValue;
