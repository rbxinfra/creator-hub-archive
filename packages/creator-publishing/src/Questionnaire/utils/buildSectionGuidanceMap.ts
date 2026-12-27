interface GuidanceOption {
  childSections?: ReadonlyArray<GuidanceSection>;
}

interface GuidanceQuestion {
  type: string;
  options?: ReadonlyArray<GuidanceOption>;
}

interface GuidanceSection {
  id?: string;
  metadata?: Readonly<Record<string, string>>;
  questions?: ReadonlyArray<GuidanceQuestion>;
}

/** Maps each section id to its `RobloxGuidanceFormatted`, including sections nested in options. */
const buildSectionGuidanceMap = (
  sections: ReadonlyArray<GuidanceSection> | undefined,
): Readonly<Record<string, string>> => {
  const map: Record<string, string> = {};
  const collectSections = (sectionList: ReadonlyArray<GuidanceSection>) => {
    sectionList.forEach((section) => {
      const guidance = section.metadata?.RobloxGuidanceFormatted;
      if (section.id && guidance) {
        map[section.id] = guidance;
      }
      section.questions?.forEach((question) => {
        question.options?.forEach((option) => {
          if (option.childSections) {
            collectSections(option.childSections);
          }
        });
      });
    });
  };
  collectSections(sections ?? []);
  return map;
};

export default buildSectionGuidanceMap;
