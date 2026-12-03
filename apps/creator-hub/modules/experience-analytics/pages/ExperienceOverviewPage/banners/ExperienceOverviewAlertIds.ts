export enum ExperienceOverviewAlertId {
  SequestrationStatus = 'sequestration-status',
  OrangeSequestration = 'orange-sequestration',
  YellowSequestration = 'yellow-sequestration',
  QualityStatus = 'quality-status',
  GeneralBreakglass = 'general-breakglass',
  MonetizationBreakglass = 'monetization-breakglass',
  ActivationEligibility = 'activation-eligibility',
  UnratedExperience = 'unrated-experience',
  UnratedExperienceGracePeriod = 'unrated-experience-grace-period',
  ModAssistRatingsReady = 'mod-assist-ratings-ready',
  // TEMPORARY (TCS, remove with the showNeedsAttentionStatus flag).
  TcsTextSubmissionLimit = 'tcs-text-submission-limit',
}
export default ExperienceOverviewAlertId;
