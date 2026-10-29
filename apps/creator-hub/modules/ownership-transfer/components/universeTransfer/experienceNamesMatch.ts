const collapseWhitespace = (value: string) => value.trim().replaceAll(/\s+/g, ' ');

const experienceNamesMatch = (enteredName: string, experienceName: string | undefined): boolean =>
  experienceName !== undefined &&
  collapseWhitespace(enteredName) === collapseWhitespace(experienceName);

export default experienceNamesMatch;
