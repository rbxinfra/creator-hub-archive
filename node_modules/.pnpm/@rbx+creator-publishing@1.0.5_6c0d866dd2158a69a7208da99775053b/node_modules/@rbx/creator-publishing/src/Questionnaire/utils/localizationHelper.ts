const convertToRobloxLocale = (localeCode: string | null) => {
  if (localeCode) {
    return localeCode.toLowerCase().replaceAll('-', '_');
  }

  return null;
};

export default convertToRobloxLocale;
