export type PrimitiveFormValue = string | boolean | null;
export type FormValues = Record<string, PrimitiveFormValue>;

export const WalletTranslationKeys = [
  'Action.AddWalletInformation',
  'Action.BackToWalletSetup',
  'Action.BackToCreatorHub',
  'Action.CancelParentRequest',
  'Action.ContinueOnboarding',
  'Action.ExitKyc',
  'Action.ExitOnboarding',
  'Action.PreviousOnboarding',
  'Action.ResumeWalletSetup',
  'Action.RetryKyc',
  'Action.SendParentRequest',
  'Action.StartWalletOnboarding',
  'Action.SubmitOnboarding',
  'Action.UnderReview',
  'Action.VerifyEmail',
  'Description.ApplicationReview',
  'Description.DailyEarnings',
  'Description.EmailUse',
  'Description.KycEmbeddingError',
  'Description.KycUnavailable',
  'Description.MinimumAge',
  'Description.NoRfiNeeded',
  'Description.ParentRequired',
  'Description.PrepareWalletInformation',
  'Description.RfiEmbeddingError',
  'Description.RfiSubmitted',
  'Description.SimpleTransfers',
  'Description.ApplicationRejected',
  'Description.WalletLanding',
  'Description.WalletReady',
  'Description.WalletUnavailable',
  'Description.WalletEligibility',
  'Error.CreatorUnderage',
  'Error.InvalidBirthDate',
  'Error.InvalidCreatorAge',
  'Error.InvalidParentEmail',
  'Error.RequiredField',
  'Heading.AgeVerification',
  'Heading.ApplicationReview',
  'Heading.DailyEarnings',
  'Heading.InformationNeeded',
  'Heading.EmbeddingError',
  'Heading.KycUnavailable',
  'Heading.NoRfiNeeded',
  'Heading.ParentRequired',
  'Heading.PersonalInformationNeeded',
  'Heading.RfiSubmitted',
  'Heading.RobloxVerification',
  'Heading.SimpleTransfers',
  'Heading.ApplicationRejected',
  'Heading.WalletLanding',
  'Heading.WalletReady',
  'Heading.WalletUnavailable',
  'Label.AgeVerificationStep',
  'Label.BirthDate',
  'Label.ContactInformationNeeded',
  'Label.DatePicker',
  'Label.EmailVerification',
  'Label.EmailVerificationChecking',
  'Label.EmailVerificationStep',
  'Label.GovernmentId',
  'Label.KycLoading',
  'Label.NextMonth',
  'Label.OnboardingGetStarted',
  'Label.OnboardingLoading',
  'Label.OpenDatePicker',
  'Label.ParentEmail',
  'Label.PreviousMonth',
  'Label.RfiFormLoading',
  'Label.RfiLoading',
  'Label.TaxIdentifier',
  'Label.WalletOnboardingLoading',
  'Message.EmailVerified',
  'Message.ParentRequestSent',
  'Placeholder.BirthDate',
] as const;

export type WalletTranslationKey = (typeof WalletTranslationKeys)[number];

export const isWalletTranslationKey = (value: string): value is WalletTranslationKey =>
  WalletTranslationKeys.some((key) => key === value);

export interface TranslationDescriptor {
  source: string;
  key: WalletTranslationKey;
  description: string;
}

export interface DependsOn {
  field: string;
  condition: 'equals' | 'notEquals';
  value: PrimitiveFormValue;
}

interface FormFieldBase {
  dependsOn?: DependsOn;
}

export interface SpacerField extends FormFieldBase {
  type: 'spacer';
  size: 'Small' | 'Medium' | 'Large' | 'XLarge';
}

export interface DivField extends FormFieldBase {
  type: 'div';
  layout: 'Column' | 'Row' | 'Actions';
  children: FormField[];
}

export interface ListField extends FormFieldBase {
  type: 'list';
  children: FormField[];
}

export interface DividerField extends FormFieldBase {
  type: 'divider';
}

export interface OnboardingPreparationField extends FormFieldBase {
  type: 'onboardingPreparationScreen';
}

export interface TextField extends FormFieldBase {
  type: 'text';
  variant: 'Heading' | 'Body' | 'Label';
  text: TranslationDescriptor;
}

export interface DateInputField extends FormFieldBase {
  type: 'dateInput';
  id: string;
  label: TranslationDescriptor;
  placeholder: TranslationDescriptor;
  helperText?: TranslationDescriptor;
  required?: boolean;
}

export interface ListItemVerifyField extends FormFieldBase {
  type: 'listItemVerify';
  id: string;
  title: TranslationDescriptor;
  description: TranslationDescriptor;
  buttonText: TranslationDescriptor;
  completedText: TranslationDescriptor;
  required?: boolean;
}

export type FormField =
  | SpacerField
  | DivField
  | ListField
  | DividerField
  | OnboardingPreparationField
  | TextField
  | DateInputField
  | ListItemVerifyField;

export interface FormStep {
  stepKey: string;
  stepLabel: TranslationDescriptor;
  fields: FormField[];
}

export interface FormSchema {
  creatorHubOnboardingFlow: {
    version: 1;
    steps: FormStep[];
  };
}

export interface FieldMetadata {
  id: string;
  stepKey: string;
  required: boolean;
  dependsOn: DependsOn | null;
  type: 'dateInput' | 'listItemVerify';
}

export type ValidationErrorCode = 'Required' | 'InvalidDate' | 'Underage' | 'InvalidAge';
export type FieldValidator = (value: PrimitiveFormValue) => true | ValidationErrorCode;
