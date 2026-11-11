import type { FunctionComponent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { IconButton, ProgressCircle, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { Creation } from '../utils/creationUrl';
import { CREATION_NOT_PUBLIC, resolveCreationUrl } from '../utils/creationUrl';

export const CREATION_URL_DEBOUNCE_MS = 500;

type CreationUrlError = 'invalidUrl' | 'creationNotPublic' | 'lookupFailed';

interface CreationUrlInputProps {
  id: string;
  creation: Creation | null;
  onCreationChange: (creation: Creation | null) => void;
  isDisabled?: boolean;
}

/**
 * Takes an experience link or root place ID, or a Marketplace item link, and shows the creation it
 * points at once resolved.
 */
const CreationUrlInput: FunctionComponent<CreationUrlInputProps> = ({
  id,
  creation,
  onCreationChange,
  isDisabled = false,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);
  const audiencesReplacementOn = enableAudiencesReplacement === true;
  const [input, setInput] = useState('');
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<CreationUrlError | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestRequestRef = useRef(0);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const label = tPendingTranslation(
    'Creation',
    'Label for the field where the IP holder pastes a link to an experience or Marketplace item',
    translationKey('Label.CreationUrl', TranslationNamespace.Licenses),
  );
  const clearLabel = tPendingTranslation(
    'Clear',
    'ARIA label for clearing the creation URL field',
    translationKey('Action.ClearCreationUrl', TranslationNamespace.Licenses),
  );

  const handleInputChange = (next: string) => {
    setInput(next);
    setError(null);
    clearTimeout(debounceRef.current);
    latestRequestRef.current += 1;
    const requestId = latestRequestRef.current;
    const trimmed = next.trim();
    if (!trimmed) {
      setIsResolving(false);
      return;
    }

    setIsResolving(true);
    debounceRef.current = setTimeout(() => {
      void resolveCreationUrl(trimmed, audiencesReplacementOn)
        .catch(() => 'lookupFailed' as const)
        .then((resolved) => {
          if (latestRequestRef.current !== requestId) {
            return;
          }
          setIsResolving(false);
          if (resolved === 'lookupFailed') {
            setError('lookupFailed');
          } else if (resolved === CREATION_NOT_PUBLIC) {
            setError('creationNotPublic');
          } else if (resolved) {
            onCreationChange(resolved);
          } else {
            setError('invalidUrl');
          }
        });
    }, CREATION_URL_DEBOUNCE_MS);
  };

  const clear = () => {
    handleInputChange('');
    onCreationChange(null);
  };

  const errorMessages: Record<CreationUrlError, string> = {
    invalidUrl: tPendingTranslation(
      'Enter a link to a game or a collectible Marketplace item.',
      'Error when the pasted link is not an experience or a collectible Marketplace item',
      translationKey('Label.InvalidCreationUrl', TranslationNamespace.Licenses),
    ),
    creationNotPublic: tPendingTranslation(
      "This creation isn't public. Enter a link to a public creation.",
      'Error when the pasted link points at an experience or Marketplace item that is not public, so an agreement cannot cover it',
      translationKey('Label.CreationNotPublic', TranslationNamespace.Licenses),
    ),
    lookupFailed: tPendingTranslation(
      'Something went wrong. Try again.',
      'Error when looking up the pasted link fails, so the IP holder should try again',
      translationKey('Label.CreationLookupFailed', TranslationNamespace.Licenses),
    ),
  };

  if (creation) {
    return (
      <TextInput
        id={id}
        data-testid='creation-url-resolved'
        size='Medium'
        label={label}
        value={creation.name}
        readOnly
        isDisabled={isDisabled}
        leadingIconNode={
          <div className='relative shrink-0 size-600 radius-circle clip'>
            <Thumbnail2d
              alt={creation.name}
              targetId={creation.thumbnailTargetId}
              type={creation.thumbnailType}
              containerClass='!static !padding-none width-full height-full block'
            />
          </div>
        }
        trailingIconNode={
          isDisabled ? undefined : (
            <IconButton
              icon='icon-regular-x'
              size='Small'
              variant='Utility'
              ariaLabel={clearLabel}
              onClick={clear}
            />
          )
        }
      />
    );
  }

  return (
    <TextInput
      id={id}
      size='Medium'
      label={label}
      value={input}
      placeholder={tPendingTranslation(
        'Enter creation URL',
        'Placeholder for the field where the IP holder pastes a link to an experience or Marketplace item',
        translationKey('Label.CreationUrlPlaceholder', TranslationNamespace.Licenses),
      )}
      isDisabled={isDisabled}
      error={error ? errorMessages[error] : undefined}
      trailingIconNode={
        isResolving ? (
          <ProgressCircle
            size='Small'
            variant='Indeterminate'
            ariaLabel={tPendingTranslation(
              'Loading',
              'ARIA label for the progress indicator shown while a creation URL resolves',
              translationKey('Label.LoadingCreationUrl', TranslationNamespace.Licenses),
            )}
          />
        ) : undefined
      }
      onChange={(event) => handleInputChange(event.target.value)}
    />
  );
};

export default CreationUrlInput;
