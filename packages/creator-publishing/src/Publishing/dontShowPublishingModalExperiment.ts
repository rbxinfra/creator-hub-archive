const DontShowPublishingModalTreatments = [0, 1] as const;
const EnableDontShowPublishingModalExperiment = false;

export const DontShowPublishingModalTreatment = {
  Control: DontShowPublishingModalTreatments[0],
  ShowCheckbox: DontShowPublishingModalTreatments[1],
} as const;

export type TDontShowPublishingModalTreatment =
  (typeof DontShowPublishingModalTreatment)[keyof typeof DontShowPublishingModalTreatment];

const DontShowPublishingModalProductionWhitelist = new Set([2620809628, 144030]);
const DontShowPublishingModalSt1Whitelist = new Set([11174519272, 11174666403]);
const DontShowPublishingModalEmptyWhitelist = new Set<number>();

const getDontShowPublishingModalWhitelist = (): ReadonlySet<number> => {
  switch (process.env.targetEnvironment) {
    case 'production':
      return DontShowPublishingModalProductionWhitelist;
    case 'sitetest1':
      return DontShowPublishingModalSt1Whitelist;
    case undefined:
    default:
      return DontShowPublishingModalEmptyWhitelist;
  }
};

/** Assigns the checkbox experiment consistently by user, with a manual treatment override. */
export const getDontShowPublishingModalTreatment = (
  userId: number,
): TDontShowPublishingModalTreatment => {
  if (getDontShowPublishingModalWhitelist().has(userId)) {
    return DontShowPublishingModalTreatment.ShowCheckbox;
  }

  if (EnableDontShowPublishingModalExperiment) {
    return DontShowPublishingModalTreatments[userId % DontShowPublishingModalTreatments.length];
  }

  return DontShowPublishingModalTreatment.Control;
};
