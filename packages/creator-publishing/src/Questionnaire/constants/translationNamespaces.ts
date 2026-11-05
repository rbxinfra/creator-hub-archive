// Package-local subset of creator-hub's `@modules/miscellaneous/localization` `TranslationNamespace`
// enum, limited to the namespaces the questionnaire uses. Values must stay identical to the app's
// so translation keys resolve the same in both surfaces.
export enum TranslationNamespace {
  Navigation = 'CreatorDashboard.Navigation',
  Error = 'CreatorDashboard.Error',
  Controls = 'CreatorDashboard.Controls',
  DeveloperQuestionnaire = 'CreatorDashboard.DeveloperQuestionnaire',
  CommonUIControls = 'CommonUI.Controls',
  Publishing = 'CreatorDashboard.Publishing',
  ConfigureItem = 'CreatorDashboard.ConfigureItem',
  Creations = 'CreatorDashboard.Creations',
  Genres = 'Experience.Genre',
}

export default TranslationNamespace;
