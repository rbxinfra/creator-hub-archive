import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { PrefillSkipped } from '../../utils/prefillLink';
import GroupApiKeyInfoBanner from './GroupApiKeyInfoBanner';

export type PrefillNoticeKind =
  | 'invalidLink'
  | 'restoreFailed'
  | 'catalogError'
  | 'allSkipped'
  | 'review';

interface PrefillNoticeProps {
  kind: PrefillNoticeKind;
  skipped?: PrefillSkipped[];
  onRetry?: () => void;
}

const noSkipped: PrefillSkipped[] = [];

/**
 * One alert for setup-link problems above the credentials table, and the review banner inside the create form.
 * Lists every entry from the link that was not added.
 */
const PrefillNotice = ({ kind, skipped = noSkipped, onRetry }: PrefillNoticeProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);

  const headings: Record<PrefillNoticeKind, string> = {
    invalidLink: tPendingTranslation(
      "This setup link can't be used. Ask its author for a new link.",
      'Alert when an API key setup link is malformed or too long',
      translationKey('Heading.PrefillInvalidLink', TranslationNamespace.OpenCloud),
    ),
    restoreFailed: tPendingTranslation(
      "Couldn't restore this setup link. Open it again.",
      'Alert when an API key setup link was lost during sign-in',
      translationKey('Heading.PrefillRestoreFailed', TranslationNamespace.OpenCloud),
    ),
    catalogError: translation.translate('Message.ErrorLoadingScopes'),
    allSkipped: tPendingTranslation(
      "None of this link's permissions can be added.",
      'Alert when every permission in an API key setup link was skipped',
      translationKey('Heading.PrefillAllSkipped', TranslationNamespace.OpenCloud),
    ),
    review: tPendingTranslation(
      'Review these permissions from a setup link. The key will be owned by you.',
      'Banner in the API key form when permissions came from a link; the key is personal',
      translationKey('Heading.PrefillReview', TranslationNamespace.OpenCloud),
    ),
  };

  // Entries are shown in link syntax, so they need no translation
  const describeSkipped = ({ raw, operations, reason }: PrefillSkipped) => {
    if (reason === 'skippedByUser') {
      return tPendingTranslation(
        '{entry} (skipped by you)',
        'Permission from a setup link that the user chose to skip; {entry} is the permission in link syntax',
        translationKey('Label.PrefillSkippedByUser', TranslationNamespace.OpenCloud),
        { entry: `${raw.split(':')[0]}::${(operations ?? []).join(',')}` },
      );
    }
    if (operations) {
      return `${raw.slice(0, raw.lastIndexOf(':') + 1)}${operations.join(',')}`;
    }
    return raw;
  };

  const isError = kind === 'invalidLink' || kind === 'restoreFailed' || kind === 'catalogError';

  return (
    <GroupApiKeyInfoBanner
      severity={isError ? 'error' : kind === 'review' ? 'info' : 'warning'}
      heading={headings[kind]}
      action={
        onRetry ? (
          <Button variant='text' color='inherit' onClick={onRetry}>
            {translation.translate('Action.TryAgain')}
          </Button>
        ) : undefined
      }
      description={
        <div className='flex flex-col gap-xsmall'>
          {skipped.length > 0 && (
            <>
              <span className='content-emphasis'>
                {tPendingTranslation(
                  'Not added from the link:',
                  'Introduces a list of permissions from a link that were not added',
                  translationKey('Label.PrefillSkippedList', TranslationNamespace.OpenCloud),
                )}
              </span>
              <ul className='margin-none'>
                {skipped.map((entry, index) => (
                  // oxlint-disable-next-line react/no-array-index-key -- the same raw entry can appear twice
                  <li key={`${index}-${entry.raw}`}>{describeSkipped(entry)}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      }
    />
  );
};

export default PrefillNotice;
