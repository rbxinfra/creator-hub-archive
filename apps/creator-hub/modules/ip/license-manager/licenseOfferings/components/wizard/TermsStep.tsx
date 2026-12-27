import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { useFlag } from '@rbx/flags';
import {
  Checkbox,
  Divider,
  Dropdown,
  Menu,
  MenuItem,
  MenuSection,
  OptionSelector,
  Toggle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { enableMultipleLicenseOptionsCreation } from '@generated/flags/contentLicensing';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  allDurationBucketsSorted,
  convertNumDaysToDurationBucket,
  getLabelForDurationBucket,
  type DurationTranslate,
} from '../../../utils/timeLimitedLicense';
import useLicenseOfferingLabels, {
  type LicenseOfferingLabels,
} from '../../hooks/useLicenseOfferingLabels';
import {
  LICENSE_KINDS,
  OFFERING_FOLLOWUPS,
  type FollowupId,
  type LicenseDuration,
  type LicenseKind,
  type LicenseOfferingDraft,
  type OfferingId,
  type WizardStepProps,
} from '../../licenseOfferingsTypes';
import {
  getTermsOfferings,
  isFollowupChecked,
  isFollowupLocked,
  isOfferingLocked,
  selectLicenseKind,
  setFollowupIncluded,
  setOfferingIncluded,
} from '../../utils/licenseOfferingDraft';
import styles from './TermsStep.module.css';

type FollowupItem = {
  id: FollowupId;
  label: string;
  isChecked: boolean;
  isDisabled: boolean;
};

const getFollowupItem = (
  draft: LicenseOfferingDraft,
  labels: LicenseOfferingLabels,
  followupId: FollowupId,
): FollowupItem => ({
  id: followupId,
  label: labels.followups[followupId].label,
  isChecked: isFollowupChecked(draft, followupId),
  isDisabled: isFollowupLocked(draft, followupId),
});

const getFollowupItems = (
  draft: LicenseOfferingDraft,
  labels: LicenseOfferingLabels,
  offeringId: OfferingId,
): FollowupItem[] =>
  OFFERING_FOLLOWUPS[offeringId].map((followupId) => getFollowupItem(draft, labels, followupId));

type FollowupListProps = {
  followups: FollowupItem[];
  onToggleFollowup: (followupId: FollowupId, isChecked: boolean) => void;
};

const FollowupList: FunctionComponent<FollowupListProps> = ({ followups, onToggleFollowup }) => (
  <div className='flex flex-col gap-small padding-left-large'>
    {followups.map((followup) => (
      <Checkbox
        key={followup.id}
        label={followup.label}
        size='Small'
        placement='Start'
        isChecked={followup.isChecked}
        isDisabled={followup.isDisabled}
        onCheckedChange={(isChecked) => onToggleFollowup(followup.id, isChecked === true)}
      />
    ))}
  </div>
);

type OfferingCardProps = {
  label: string;
  description: string;
  isIncluded: boolean;
  isLocked: boolean;
  followups: FollowupItem[];
  onToggle: (isIncluded: boolean) => void;
  onToggleFollowup: FollowupListProps['onToggleFollowup'];
};

/** Uses the Medium OptionSelector tokens so it matches the license type options; Card has a larger heading. */
const OfferingCard: FunctionComponent<OfferingCardProps> = ({
  label,
  description,
  isIncluded,
  isLocked,
  followups,
  onToggle,
  onToggleFollowup,
}) => (
  <div
    className={`flex flex-col bg-none width-full radius-medium stroke-standard padding-xlarge ${
      isIncluded ? 'stroke-system-contrast' : 'stroke-emphasis'
    }`}>
    <div className='flex justify-between gap-small'>
      <div className='flex flex-col gap-xsmall'>
        <span className='text-title-medium padding-y-xxsmall content-emphasis'>{label}</span>
        <span className='text-body-medium content-default'>{description}</span>
      </div>
      <Toggle
        aria-label={label}
        size='Small'
        isChecked={isIncluded}
        isDisabled={isLocked}
        onCheckedChange={onToggle}
      />
    </div>
    {followups.length > 0 && (
      <div
        className={styles.followups}
        data-open={isIncluded}
        aria-hidden={!isIncluded}
        inert={!isIncluded}>
        <div className={styles.followupsInner}>
          <div className='flex flex-col gap-large padding-top-large'>
            <Divider className='stroke-muted' />
            <FollowupList followups={followups} onToggleFollowup={onToggleFollowup} />
          </div>
        </div>
      </div>
    )}
  </div>
);

type LicenseKindOptionsProps = {
  licenseKinds: LicenseOfferingLabels['licenseKinds'];
  selectedKind: LicenseKind | undefined;
  onSelect: (kind: LicenseKind) => void;
};

const LicenseKindOptions: FunctionComponent<LicenseKindOptionsProps> = ({
  licenseKinds,
  selectedKind,
  onSelect,
}) => (
  <div className='flex flex-col gap-medium'>
    {LICENSE_KINDS.map((kind) => (
      <OptionSelector
        key={kind}
        type='Radio'
        layout='Vertical'
        size='Medium'
        label={licenseKinds[kind].label}
        description={licenseKinds[kind].description}
        isSelected={selectedKind === kind}
        onSelect={() => onSelect(kind)}
      />
    ))}
  </div>
);

type DurationFieldProps = {
  label: string;
  placeholder: string;
  duration: LicenseDuration | undefined;
  translateDuration: DurationTranslate;
  onSelect: (duration: LicenseDuration) => void;
};

const PERPETUAL_VALUE = 'perpetual';

/** Dropdown values are strings, so map the selected value back to a duration. */
const parseDurationValue = (value: string): LicenseDuration | undefined => {
  if (value === PERPETUAL_VALUE) {
    return 'perpetual';
  }
  return convertNumDaysToDurationBucket(Number(value));
};

/** Perpetual first, then every time-limited bucket, as one list of dropdown options. */
const getDurationOptions = (translateDuration: DurationTranslate) => {
  const unknownLabel = translateDuration('Label.Unknown');
  return [
    { value: PERPETUAL_VALUE, title: translateDuration('Label.Perpetual') },
    ...allDurationBucketsSorted.map((bucket) => ({
      value: String(bucket),
      title: getLabelForDurationBucket(bucket, translateDuration, unknownLabel),
    })),
  ];
};

const DurationField: FunctionComponent<DurationFieldProps> = ({
  label,
  placeholder,
  duration,
  translateDuration,
  onSelect,
}) => {
  const options = getDurationOptions(translateDuration);
  return (
    <Dropdown
      label={label}
      size='Medium'
      placeholder={placeholder}
      value={duration === undefined ? '' : String(duration)}
      onValueChange={(value) => {
        const selected = parseDurationValue(value);
        if (selected === undefined) {
          return;
        }
        onSelect(selected);
      }}>
      <Menu size='Medium'>
        <MenuSection>
          {options.map((option) => (
            <MenuItem key={option.value} value={option.value} title={option.title} />
          ))}
        </MenuSection>
      </Menu>
    </Dropdown>
  );
};

const TermsStep: FunctionComponent<WizardStepProps> = ({ draft, onChange }) => {
  const labels = useLicenseOfferingLabels();
  const { translateWithNamespace } = useTranslation();
  const translateDuration: DurationTranslate = (key, args) =>
    translateWithNamespace(TranslationNamespace.AgreementsManager, key, args);
  const { value: allowMultipleOfferings } = useFlag(enableMultipleLicenseOptionsCreation);
  const offeringIds = getTermsOfferings(draft.licenseKind);

  const handleKindSelect = useCallback(
    (kind: LicenseKind) => {
      onChange(selectLicenseKind(draft, kind));
    },
    [draft, onChange],
  );
  const handleOfferingToggle = useCallback(
    (offeringId: OfferingId, isIncluded: boolean) => {
      onChange(setOfferingIncluded(draft, offeringId, isIncluded, allowMultipleOfferings ?? false));
    },
    [allowMultipleOfferings, draft, onChange],
  );
  const handleFollowupToggle = useCallback(
    (followupId: FollowupId, isChecked: boolean) => {
      onChange(setFollowupIncluded(draft, followupId, isChecked));
    },
    [draft, onChange],
  );
  const handleDurationSelect = useCallback(
    (duration: LicenseDuration) => {
      onChange({ duration });
    },
    [onChange],
  );

  return (
    <div className='flex flex-col gap-xlarge'>
      <section className='flex flex-col gap-medium'>
        <h3 className='text-title-medium content-emphasis margin-none'>
          {labels.terms.typeOfLicense}
        </h3>
        <LicenseKindOptions
          licenseKinds={labels.licenseKinds}
          selectedKind={draft.licenseKind}
          onSelect={handleKindSelect}
        />
      </section>
      {draft.licenseKind != null && (
        <section className='flex flex-col gap-medium'>
          <h3 className='text-title-medium content-emphasis margin-none'>
            {labels.terms.whatCreatorsCanBuild}
          </h3>
          {offeringIds.map((offeringId) => (
            <OfferingCard
              key={offeringId}
              label={labels.offerings[offeringId].label}
              description={labels.offerings[offeringId].description}
              isIncluded={draft.includedOfferings[offeringId]}
              isLocked={isOfferingLocked(draft.licenseKind, offeringId)}
              followups={getFollowupItems(draft, labels, offeringId)}
              onToggle={(isIncluded) => handleOfferingToggle(offeringId, isIncluded)}
              onToggleFollowup={handleFollowupToggle}
            />
          ))}
        </section>
      )}
      <DurationField
        label={labels.terms.licenseDuration}
        placeholder={labels.terms.selectAnOption}
        duration={draft.duration}
        translateDuration={translateDuration}
        onSelect={handleDurationSelect}
      />
    </div>
  );
};

export default TermsStep;
