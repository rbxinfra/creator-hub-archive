import { AgreementStatus } from '@rbx/client-content-licensing-api/v1';

export type MatchStatusTone = 'default' | 'error' | 'success' | 'warning';
export type MatchStatusIcon = 'info' | 'time';

export interface MatchStatusPresentation {
  icon: MatchStatusIcon;
  tone: MatchStatusTone;
  translationKey: string;
}

const noOfferSentPresentation: MatchStatusPresentation = {
  icon: 'info',
  tone: 'default',
  translationKey: 'Label.NoOfferSent',
};

const unknownPresentation: MatchStatusPresentation = {
  icon: 'info',
  tone: 'default',
  translationKey: 'Label.Unknown',
};

const errorPresentation: MatchStatusPresentation = {
  icon: 'info',
  tone: 'error',
  translationKey: 'Label.ErrorFetchingStatus',
};

const statusToPresentation: Record<AgreementStatus, MatchStatusPresentation> = {
  [AgreementStatus.Disputed]: {
    icon: 'time',
    tone: 'error',
    translationKey: 'Label.Disputed',
  },
  [AgreementStatus.Inquired]: {
    icon: 'info',
    tone: 'warning',
    translationKey: 'Label.CreatorRequested',
  },
  [AgreementStatus.Accepted]: {
    icon: 'info',
    tone: 'success',
    translationKey: 'Label.Accepted',
  },
  [AgreementStatus.Archived]: noOfferSentPresentation,
  [AgreementStatus.Cancelled]: noOfferSentPresentation,
  [AgreementStatus.Expired]: noOfferSentPresentation,
  [AgreementStatus.Terminated]: noOfferSentPresentation,
  [AgreementStatus.Unsuccessful]: noOfferSentPresentation,
  [AgreementStatus.Active]: unknownPresentation,
  [AgreementStatus.Invalid]: unknownPresentation,
  [AgreementStatus.None]: unknownPresentation,
  [AgreementStatus.Pending]: unknownPresentation,
  [AgreementStatus.ConditionalOffer]: {
    icon: 'time',
    tone: 'warning',
    translationKey: 'Label.ConditionalOffer',
  },
  [AgreementStatus.Draft]: unknownPresentation,
};

export const getMatchStatusPresentation = (
  status: AgreementStatus | undefined,
  isError = false,
): MatchStatusPresentation => {
  if (isError) {
    return errorPresentation;
  }
  return status ? statusToPresentation[status] : noOfferSentPresentation;
};
