import type { FunctionComponent } from 'react';
import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import useCheckSalesAvenueLicenseRegistration from '../hooks/useCheckSalesAvenueLicenseRegistration';
import { useLogCreatorLicenseRequestFailure } from '../hooks/useLogCreatorLicenseRequestFailure';
import { toContentLicensingCreatorType } from '../utils/creatorContentType';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import {
  getTotalResolvedSalesAvenues,
  hasResolvedSalesAvenue,
  isDuplicateSalesAvenueWithinType,
  MAX_COLLABORATION_SALES_AVENUES,
  SalesAvenueProductType,
  type CollaborationSalesAvenues,
  type SalesAvenueSelection,
} from '../utils/salesAvenue';
import SalesAvenueResolvedListItem from './SalesAvenueResolvedListItem';
import { SalesAvenueTextField, type SalesAvenueInputStatus } from './SalesAvenueTextField';

type SalesAvenueInputStatuses = {
  developerProduct: SalesAvenueInputStatus;
  gamePass: SalesAvenueInputStatus;
};

type SalesAvenueFieldError =
  | { kind: 'duplicate' }
  | { kind: 'registered'; licenseName: string }
  | { kind: 'registrationCheckFailed' };

type SalesAvenueFieldErrors = {
  developerProduct: SalesAvenueFieldError | null;
  gamePass: SalesAvenueFieldError | null;
};

const EMPTY_INPUT_STATUSES: SalesAvenueInputStatuses = {
  developerProduct: 'empty',
  gamePass: 'empty',
};

const EMPTY_FIELD_ERRORS: SalesAvenueFieldErrors = {
  developerProduct: null,
  gamePass: null,
};

function getSalesAvenueStatusKey(
  productType: SalesAvenueProductType,
): keyof SalesAvenueInputStatuses {
  return productType === SalesAvenueProductType.GamePass ? 'gamePass' : 'developerProduct';
}

function getSalesAvenueFieldErrorMessage(
  fieldError: SalesAvenueFieldError | null,
  duplicateMessage: string,
  getRegisteredMessage: (licenseName: string) => string,
  registrationCheckFailedMessage: string,
): string | undefined {
  if (fieldError?.kind === 'duplicate') {
    return duplicateMessage;
  }
  if (fieldError?.kind === 'registered') {
    return getRegisteredMessage(fieldError.licenseName);
  }
  if (fieldError?.kind === 'registrationCheckFailed') {
    return registrationCheckFailedMessage;
  }
  return undefined;
}

interface SalesAvenueSectionHeaderProps {
  label: string;
  href: string | null;
}

function SalesAvenueSectionHeader({ label, href }: SalesAvenueSectionHeaderProps) {
  if (!href) {
    return (
      <Typography variant='h6' component='h3'>
        {label}
      </Typography>
    );
  }

  return (
    <Typography variant='h6' component='h3'>
      <Link href={href} target='_blank' rel='noopener noreferrer'>
        {label}
      </Link>
    </Typography>
  );
}

interface CollaborationSalesAvenueFieldsProps {
  universeId: number | null;
  salesAvenues: CollaborationSalesAvenues;
  onChange: (salesAvenues: CollaborationSalesAvenues) => void;
  onStateChange?: (state: {
    isPending: boolean;
    isComplete: boolean;
    hasUnsubmittedInput: boolean;
  }) => void;
  showRequiredErrors?: boolean;
  showUnsubmittedErrors?: boolean;
  onUnsubmittedErrorReset?: () => void;
  licenseId?: string;
}

const CollaborationSalesAvenueFields: FunctionComponent<CollaborationSalesAvenueFieldsProps> = ({
  universeId,
  salesAvenues,
  onChange,
  onStateChange,
  showRequiredErrors = false,
  showUnsubmittedErrors = false,
  onUnsubmittedErrorReset,
  licenseId,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { selectedCreator } = useContext(SelectedCreatorContext);
  const logFailure = useLogCreatorLicenseRequestFailure();
  const { mutateAsync: checkSalesAvenueLicenseRegistration } =
    useCheckSalesAvenueLicenseRegistration();
  const registrationRequestIdRef = useRef(0);
  const salesAvenuesRef = useRef(salesAvenues);
  // oxlint-disable-next-line react/refs -- in-flight registration lookup must append onto the latest list after a concurrent remove
  salesAvenuesRef.current = salesAvenues;
  const [inputStatuses, setInputStatuses] =
    useState<SalesAvenueInputStatuses>(EMPTY_INPUT_STATUSES);
  const [developerProductInputKey, setDeveloperProductInputKey] = useState(0);
  const [gamePassInputKey, setGamePassInputKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<SalesAvenueFieldErrors>(EMPTY_FIELD_ERRORS);
  const totalResolved = getTotalResolvedSalesAvenues(salesAvenues);
  const inputsDisabled = totalResolved >= MAX_COLLABORATION_SALES_AVENUES;
  const developerProductPending = inputStatuses.developerProduct === 'resolving';
  const gamePassPending = inputStatuses.gamePass === 'resolving';
  const developerProductHasUnsubmittedInput = inputStatuses.developerProduct === 'dirty';
  const gamePassHasUnsubmittedInput = inputStatuses.gamePass === 'dirty';
  const showRequiredError = showRequiredErrors && !hasResolvedSalesAvenue(salesAvenues);
  const isLookupPending = developerProductPending || gamePassPending;
  const developerProductFieldError = fieldErrors.developerProduct;
  const gamePassFieldError = fieldErrors.gamePass;
  const unsubmittedErrorMessage = tPendingTranslation(
    'Did you mean to add this ID?',
    'Error shown beneath a sales avenue ID field when the user tries to continue without adding the typed ID.',
    translationKey(
      'Error.UnsubmittedCollaborationLicenseRevenueTarget',
      TranslationNamespace.Licenses,
    ),
  );
  const alreadyRegisteredErrorMessage = (licenseName: string) =>
    tPendingTranslation(
      'This item is already attached to "{licenseName}". Please add another one.',
      'Error shown to the user underneath the game pass or development product input when the inputted item has already been attached to a previous agreement. {licenseName} refers to the name of the license associated the previous agreement.',
      translationKey(
        'Error.CollaborationLicenseRevenueTargetAlreadyLinked',
        TranslationNamespace.Licenses,
      ),
      { licenseName },
    );
  const registrationCheckFailedMessage = tPendingTranslation(
    "Couldn't check whether this item is used in an existing license agreement. Try again.",
    'Error shown when the creator license request flow cannot check whether a game pass or developer product is already used in a license agreement.',
    translationKey('Error.CouldNotCheckLicenseRegistration', TranslationNamespace.Licenses),
  );
  const developerProductsHref = useMemo(
    () =>
      universeId != null
        ? `${process.env.baseUrl}${dashboard.getMonetizationDeveloperProductsUrl(universeId)}`
        : null,
    [universeId],
  );
  const gamePassesHref = useMemo(
    () =>
      universeId != null
        ? `${process.env.baseUrl}${dashboard.getMonetizationPassesUrl(universeId)}`
        : null,
    [universeId],
  );

  const clearFieldErrors = useCallback(() => {
    registrationRequestIdRef.current += 1;
    setFieldErrors(EMPTY_FIELD_ERRORS);
    onUnsubmittedErrorReset?.();
  }, [onUnsubmittedErrorReset]);

  const resetInputsAfterReachingCap = useCallback(() => {
    // Remount both inputs so leftover invalid/pending text cannot remain stuck in a disabled
    // field the user can no longer clear.
    setDeveloperProductInputKey((current) => current + 1);
    setGamePassInputKey((current) => current + 1);
    setFieldErrors(EMPTY_FIELD_ERRORS);
    setInputStatuses(EMPTY_INPUT_STATUSES);
    onStateChange?.({
      isPending: false,
      isComplete: true,
      hasUnsubmittedInput: false,
    });
  }, [onStateChange]);

  const notifyStateChange = useCallback(
    ({
      statuses: nextStatuses = inputStatuses,
      salesAvenues: nextSalesAvenues = salesAvenues,
    }: {
      statuses?: SalesAvenueInputStatuses;
      salesAvenues?: CollaborationSalesAvenues;
    } = {}) => {
      onStateChange?.({
        isPending:
          nextStatuses.gamePass === 'resolving' || nextStatuses.developerProduct === 'resolving',
        isComplete: hasResolvedSalesAvenue(nextSalesAvenues),
        hasUnsubmittedInput:
          nextStatuses.gamePass === 'dirty' || nextStatuses.developerProduct === 'dirty',
      });
    },
    [inputStatuses, onStateChange, salesAvenues],
  );

  const remountSalesAvenueInput = useCallback((productType: SalesAvenueProductType) => {
    if (productType === SalesAvenueProductType.GamePass) {
      setGamePassInputKey((current) => current + 1);
      return;
    }
    setDeveloperProductInputKey((current) => current + 1);
  }, []);

  const handleSalesAvenueResolved = useCallback(
    (productType: SalesAvenueProductType, selection: SalesAvenueSelection | undefined) => {
      const statusKey = getSalesAvenueStatusKey(productType);
      setFieldErrors((current) => ({ ...current, [statusKey]: null }));

      if (!selection) {
        return;
      }

      if (isDuplicateSalesAvenueWithinType(productType, selection.id, salesAvenues)) {
        setFieldErrors((current) => ({ ...current, [statusKey]: { kind: 'duplicate' } }));
        remountSalesAvenueInput(productType);
        return;
      }

      const requestId = registrationRequestIdRef.current + 1;
      registrationRequestIdRef.current = requestId;
      const resolvingStatuses = { ...inputStatuses, [statusKey]: 'resolving' as const };
      setInputStatuses(resolvingStatuses);
      notifyStateChange({ statuses: resolvingStatuses });

      void (async () => {
        let occupyingLicenseName: string | null = null;
        const creatorId = selectedCreator?.creatorId;
        const creatorType = selectedCreator?.creatorType;

        if (creatorId != null && creatorType != null && universeId != null) {
          try {
            occupyingLicenseName = await checkSalesAvenueLicenseRegistration({
              creatorType: toContentLicensingCreatorType(creatorType),
              creatorId: String(creatorId),
              universeId,
              productType,
              productId: selection.id,
            });
          } catch (error) {
            if (registrationRequestIdRef.current !== requestId) {
              return;
            }

            logFailure(error, {
              step: CreatorLicenseRequestFailureStep.SetLicenseRequirements,
              operation: CreatorLicenseRequestFailureOperation.CheckSalesAvenueRegistration,
              licenseId,
              creatorId,
              creatorType,
              experienceId: universeId,
            });
            const emptyStatuses = { ...resolvingStatuses, [statusKey]: 'empty' as const };
            setFieldErrors((current) => ({
              ...current,
              [statusKey]: { kind: 'registrationCheckFailed' },
            }));
            setInputStatuses(emptyStatuses);
            notifyStateChange({ statuses: emptyStatuses });
            remountSalesAvenueInput(productType);
            return;
          }
        }

        if (registrationRequestIdRef.current !== requestId) {
          return;
        }

        if (occupyingLicenseName != null) {
          const emptyStatuses = { ...resolvingStatuses, [statusKey]: 'empty' as const };
          setFieldErrors((current) => ({
            ...current,
            [statusKey]: { kind: 'registered', licenseName: occupyingLicenseName },
          }));
          setInputStatuses(emptyStatuses);
          notifyStateChange({ statuses: emptyStatuses });
          remountSalesAvenueInput(productType);
          return;
        }

        const currentSalesAvenues = salesAvenuesRef.current;
        const nextSalesAvenues =
          productType === SalesAvenueProductType.GamePass
            ? {
                ...currentSalesAvenues,
                gamePasses: [...currentSalesAvenues.gamePasses, selection],
              }
            : {
                ...currentSalesAvenues,
                developerProducts: [...currentSalesAvenues.developerProducts, selection],
              };
        onChange(nextSalesAvenues);

        if (getTotalResolvedSalesAvenues(nextSalesAvenues) >= MAX_COLLABORATION_SALES_AVENUES) {
          resetInputsAfterReachingCap();
          return;
        }

        const emptyStatuses = { ...resolvingStatuses, [statusKey]: 'empty' as const };
        setInputStatuses(emptyStatuses);
        notifyStateChange({
          statuses: emptyStatuses,
          salesAvenues: nextSalesAvenues,
        });
        remountSalesAvenueInput(productType);
      })();
    },
    [
      checkSalesAvenueLicenseRegistration,
      inputStatuses,
      licenseId,
      logFailure,
      notifyStateChange,
      onChange,
      remountSalesAvenueInput,
      resetInputsAfterReachingCap,
      salesAvenues,
      selectedCreator,
      universeId,
    ],
  );

  const handleDeveloperProductResolved = useCallback(
    (developerProduct: SalesAvenueSelection | undefined) => {
      handleSalesAvenueResolved(SalesAvenueProductType.DeveloperProduct, developerProduct);
    },
    [handleSalesAvenueResolved],
  );

  const handleGamePassResolved = useCallback(
    (gamePass: SalesAvenueSelection | undefined) => {
      handleSalesAvenueResolved(SalesAvenueProductType.GamePass, gamePass);
    },
    [handleSalesAvenueResolved],
  );

  const handleDeveloperProductLookupFailure = useCallback(
    (lookupError: unknown) => {
      logFailure(lookupError, {
        step: CreatorLicenseRequestFailureStep.SetLicenseRequirements,
        operation: CreatorLicenseRequestFailureOperation.LookupDeveloperProduct,
        licenseId,
        creatorId: selectedCreator?.creatorId,
        creatorType: selectedCreator?.creatorType,
        experienceId: universeId ?? undefined,
      });
    },
    [licenseId, logFailure, selectedCreator?.creatorId, selectedCreator?.creatorType, universeId],
  );

  const handleGamePassLookupFailure = useCallback(
    (lookupError: unknown) => {
      logFailure(lookupError, {
        step: CreatorLicenseRequestFailureStep.SetLicenseRequirements,
        operation: CreatorLicenseRequestFailureOperation.LookupGamePass,
        licenseId,
        creatorId: selectedCreator?.creatorId,
        creatorType: selectedCreator?.creatorType,
        experienceId: universeId ?? undefined,
      });
    },
    [licenseId, logFailure, selectedCreator?.creatorId, selectedCreator?.creatorType, universeId],
  );

  const handleRemoveDeveloperProduct = useCallback(
    (productId: number) => {
      const nextSalesAvenues = {
        ...salesAvenues,
        developerProducts: salesAvenues.developerProducts.filter((entry) => entry.id !== productId),
      };
      onChange(nextSalesAvenues);
      notifyStateChange({ salesAvenues: nextSalesAvenues });
    },
    [notifyStateChange, onChange, salesAvenues],
  );

  const handleRemoveGamePass = useCallback(
    (gamePassId: number) => {
      const nextSalesAvenues = {
        ...salesAvenues,
        gamePasses: salesAvenues.gamePasses.filter((entry) => entry.id !== gamePassId),
      };
      onChange(nextSalesAvenues);
      notifyStateChange({ salesAvenues: nextSalesAvenues });
    },
    [notifyStateChange, onChange, salesAvenues],
  );

  const handleDeveloperProductInputStatusChange = useCallback(
    (status: SalesAvenueInputStatus) => {
      if (status === 'dirty') {
        onUnsubmittedErrorReset?.();
      }
      const nextStatuses = { ...inputStatuses, developerProduct: status };
      setInputStatuses(nextStatuses);
      notifyStateChange({ statuses: nextStatuses });
    },
    [inputStatuses, notifyStateChange, onUnsubmittedErrorReset],
  );

  const handleGamePassInputStatusChange = useCallback(
    (status: SalesAvenueInputStatus) => {
      if (status === 'dirty') {
        onUnsubmittedErrorReset?.();
      }
      const nextStatuses = { ...inputStatuses, gamePass: status };
      setInputStatuses(nextStatuses);
      notifyStateChange({ statuses: nextStatuses });
    },
    [inputStatuses, notifyStateChange, onUnsubmittedErrorReset],
  );

  return (
    <Grid item container flexDirection='column' alignItems='left' paddingBottom={1} spacing={2}>
      <Grid item>
        <Typography variant='h6'>
          {tPendingTranslation(
            'Designate IP sales products',
            'Title text shown for the section where users would designate a sales avenue asset ID or IDs to be used for a In-game sales license. In-game sales licenses require a specific ID or IDs so that the license knows what to monetize on.',
            translationKey(
              'Header.CollaborationLicenseDesignateRevenueTarget',
              TranslationNamespace.Licenses,
            ),
          )}
        </Typography>
      </Grid>
      <Grid item>
        <Typography variant='body1'>
          {tPendingTranslation(
            'Enter all developer product IDs or game pass IDs that will be used for the sale of IP-based items.',
            'Description text shown for the section where users designate an ID or IDs for where a In-game sales license is expected to monetize an in-experience item being sold.',
            translationKey(
              'Description.CollaborationLicenseDesignateRevenueTarget',
              TranslationNamespace.Licenses,
            ),
          )}
        </Typography>
      </Grid>
      <Grid item container flexDirection='column' spacing={1}>
        <Grid item>
          <SalesAvenueSectionHeader
            label={translate('Label.DeveloperProducts')}
            href={developerProductsHref}
          />
        </Grid>
        <Grid item>
          <SalesAvenueTextField
            key={`sales-avenue-developer-product-input-${developerProductInputKey}`}
            id='sales-avenue-developer-product'
            data-testid='sales-avenue-developer-product-field'
            universeId={universeId}
            productType='DeveloperProduct'
            onChange={handleDeveloperProductResolved}
            onInputStatusChange={handleDeveloperProductInputStatusChange}
            onDuplicateErrorReset={clearFieldErrors}
            onLookupFailure={handleDeveloperProductLookupFailure}
            disabled={inputsDisabled || isLookupPending}
            showRequiredError={showRequiredError && developerProductFieldError == null}
            requiredErrorMessage={translate('Error.CollaborationLicenseRevenueTargetRequired')}
            showUnsubmittedError={showUnsubmittedErrors && developerProductHasUnsubmittedInput}
            unsubmittedErrorMessage={unsubmittedErrorMessage}
            error={developerProductFieldError != null}
            helperText={getSalesAvenueFieldErrorMessage(
              developerProductFieldError,
              translate('Error.DuplicateCollaborationLicenseRevenueTarget'),
              alreadyRegisteredErrorMessage,
              registrationCheckFailedMessage,
            )}
            fullWidth
          />
        </Grid>
        {salesAvenues.developerProducts.toReversed().map((entry) => (
          <Grid item key={`developer-product-${entry.id}`}>
            <SalesAvenueResolvedListItem
              entry={entry}
              onClear={() => {
                handleRemoveDeveloperProduct(entry.id);
              }}
            />
          </Grid>
        ))}
      </Grid>
      <Grid item container flexDirection='column' spacing={1}>
        <Grid item>
          <SalesAvenueSectionHeader label={translate('Label.GamePasses')} href={gamePassesHref} />
        </Grid>
        <Grid item>
          <SalesAvenueTextField
            key={`sales-avenue-game-pass-input-${gamePassInputKey}`}
            id='sales-avenue-game-pass'
            data-testid='sales-avenue-game-pass-field'
            universeId={universeId}
            productType='GamePass'
            onChange={handleGamePassResolved}
            onInputStatusChange={handleGamePassInputStatusChange}
            onDuplicateErrorReset={clearFieldErrors}
            onLookupFailure={handleGamePassLookupFailure}
            disabled={inputsDisabled || isLookupPending}
            showRequiredError={showRequiredError && gamePassFieldError == null}
            requiredErrorMessage={translate('Error.CollaborationLicenseRevenueTargetRequired')}
            showUnsubmittedError={showUnsubmittedErrors && gamePassHasUnsubmittedInput}
            unsubmittedErrorMessage={unsubmittedErrorMessage}
            error={gamePassFieldError != null}
            helperText={getSalesAvenueFieldErrorMessage(
              gamePassFieldError,
              translate('Error.DuplicateCollaborationLicenseRevenueTarget'),
              alreadyRegisteredErrorMessage,
              registrationCheckFailedMessage,
            )}
            fullWidth
          />
        </Grid>
        {salesAvenues.gamePasses.toReversed().map((entry) => (
          <Grid item key={`game-pass-${entry.id}`}>
            <SalesAvenueResolvedListItem
              entry={entry}
              onClear={() => {
                handleRemoveGamePass(entry.id);
              }}
            />
          </Grid>
        ))}
      </Grid>
    </Grid>
  );
};

export default CollaborationSalesAvenueFields;
