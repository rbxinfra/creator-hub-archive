import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { getBuildTarget } from '../../utils/buildTarget';

export const RADIO_BUTTON_QUESTION_TYPE = 'RadioButtonQuestion';
export const CHECKBOX_QUESTION_TYPE = 'CheckBoxQuestion';
export const TEXTBOX_QUESTION_TYPE = 'TextBoxQuestion';
export const QUESTIONNAIRE_TRANSLATION_KEYS = {
  MISSING_QUESTIONNAIRE_ID_TITLE: 'Title.MissingQuestionnaireId',
  MISSING_QUESTIONNAIRE_ID_MESSAGE: 'Message.MissingQuestionnaireId',
  CHANGED_QUESTIONNAIRE_ID_TITLE: 'Title.ChangedQuestionnaireId',
  CHANGED_QUESTIONNAIRE_ID_MESSAGE: 'Message.ChangedQuestionnaireId',
  MISSING_DESCRIPTOR_TITLE: 'Title.MissingDescriptor',
  MISSING_DESCRIPTOR_MESSAGE: 'Message.MissingDescriptor',
  STARTED: {
    titleKey: 'Title.InProgress',
    buttonKey: 'Button.Resume',
  },
  NOT_STARTED: {
    titleKey: 'Title.NotStarted',
    buttonKey: 'Button.Start',
  },
  SUBMITTED: {
    titleKey: 'Title.QuestionnaireSubmitted',
    buttonKey: 'Button.RetryQuestionnaire',
  },
};

export const GUIDELINES_TRANSLATION_KEYS = {
  STARTED: {
    titleKey: 'Title.GuidelinesInProgress',
    buttonKey: 'Button.Resume',
  },
  NOT_STARTED: {
    titleKey: 'Title.GuidelinesNotStarted',
    buttonKey: 'Button.Start',
  },
  SUBMITTED_OLD_VERSION: {
    titleKey: 'Title.GuidelinesSubmittedOldVersion',
    buttonKey: 'Button.Update',
  },
  SUBMITTED_NEW_VERSION: {
    titleKey: 'Title.GuidelinesSubmittedNewVersion',
    buttonKey: 'Button.Restart',
  },
  SUBMITTED_NEW_VERSION_STARTED: {
    titleKey: 'Title.GuidelinesSubmittedNewVersionInProgress',
    buttonKey: 'Button.Resume',
  },
  SUBMITTED_REJECTED: {
    titleKey: 'Title.GuidelinesSubmittedModeratorRejected',
    buttonKey: 'Button.Restart',
  },
};

export const CONTENT_MATURITY_TRANSLATION_KEYS = {
  STARTED: {
    titleKey: 'Title.GuidelinesInProgress',
    buttonKey: 'Button.Resume',
  },
  NOT_STARTED: {
    titleKey: 'Title.GuidelinesNotStarted',
    buttonKey: 'Button.Start',
  },
  SUBMITTED_OLD_VERSION: {
    titleKey: 'Title.GuidelinesSubmittedOldVersion',
    buttonKey: 'Button.Update',
  },
  SUBMITTED_NEW_VERSION: {
    titleKey: 'Title.GuidelinesSubmittedNewVersion',
    buttonKey: 'Button.Restart',
  },
  SUBMITTED_NEW_VERSION_STARTED: {
    titleKey: 'Title.GuidelinesSubmittedNewVersionInProgress',
    buttonKey: 'Button.Resume',
  },
  SUBMITTED_REJECTED: {
    titleKey: 'Title.GuidelinesSubmittedModeratorRejected',
    buttonKey: 'Button.Restart',
  },
};

export const PROGRESS_STATES = {
  SUBMITTED: 'submitted',
  STARTED: 'started',
  NOT_STARTED: 'not_started',
};

const CREATOR_HUB_URL = getProductionCreatorHubUrl(getBuildTarget());

export const POLICY_API_LINKS = `${CREATOR_HUB_URL}/docs/reference/engine/classes/PolicyService`;

export const EXPERIENCE_GUIDELINES_LINKS = `${CREATOR_HUB_URL}/docs/production/promotion/experience-guidelines`;

export const CONTENT_RATINGS_DOCS_URL = `${CREATOR_HUB_URL}/docs/production/publishing/content-ratings`;

// Foundation's Accordion `hasDivider` skips the last item and only applies within one Accordion,
// so questionnaire accordions draw their own bottom divider under every section.
export const ACCORDION_DIVIDER_CLASS_NAME =
  'stroke-default [border-bottom-style:solid] [border-bottom-width:var(--stroke-standard)]';

// Foundation wraps trigger children in a content-sized span; grow it so trigger rows can push
// status badges and icons to the trailing edge with `justify-between`.
export const ACCORDION_TRIGGER_CLASS_NAME = '[&>div>span]:grow-1';
