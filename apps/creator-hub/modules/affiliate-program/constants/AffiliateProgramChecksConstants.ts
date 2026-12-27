import type { EligibilityStatus } from '@modules/eligibility/components/EligibilityRow';

export interface EligibilityCheckIntlKeyProps {
  title: string;
  titleShort: string;
  description: string;
  descriptionShort: string;
  buttonText: string;
  /** Previous label, used while buttonText isn't translated yet (Luobu has no locale fallback). */
  buttonTextFallback?: string;
  buttonTextVerified?: string;
  /** Which side of the label the open-in-new icon sits on. */
  linkIconPosition?: 'start' | 'end';
}

export enum EligibilityCheckType {
  Id = 'Id',
  Moderation = 'Moderation',
}

export interface EligibilityCheckProps {
  status: EligibilityStatus;
  verifyLink?: () => void;
  isOpenInNewLink?: boolean;
}

export const EligibilityCheckIntlKeys: Record<EligibilityCheckType, EligibilityCheckIntlKeyProps> =
  {
    [EligibilityCheckType.Id]: {
      title: 'Title.VerifyId',
      titleShort: 'Title.VerifyIdShort',
      description: 'Description.VerifyId',
      descriptionShort: 'Description.VerifyIdShort',
      buttonText: 'Action.StartVerification',
      buttonTextFallback: 'Action.VerifyId',
      linkIconPosition: 'start',
    },
    [EligibilityCheckType.Moderation]: {
      title: 'Title.ModerationHistory',
      titleShort: 'Title.ModerationHistoryShort',
      description: 'Description.ModerationHistory',
      descriptionShort: 'Description.ModerationHistoryShort',
      buttonText: '',
    },
  };
