import { useMemo, useState } from 'react';
import { z } from 'zod';
import { Button, Divider, ProgressCircle } from '@rbx/foundation-ui';
import {
  Locale,
  type TTranslationKey,
  useLocalization,
  useTranslation,
  withTranslation,
} from '@rbx/intl';
import type { Violation } from '@modules/clients/moderationPortal';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// NOTE: This is a bit of a hack mirroring other inaccessible components for displaying Violations.
// Should be replaced with a unified, general-purpose violation view component at some point.

// "None" and "Invalid" have no user-facing policy, so they are never shown as a reason.
const HIDDEN_ABUSE_TYPES = new Set(['VIOLATION_TYPE_NONE', 'VIOLATION_TYPE_INVALID']);

const PLATFORM_EVIDENCE_TYPE = 'platform';

const platformElementSchema = z.union([
  z
    .object({
      type: z.literal('text'),
      labelKey: z.string(),
      text: z.string().optional(),
      textKey: z.string().optional(),
      textKeyParameters: z.record(z.string(), z.string()).optional(),
    })
    .refine((element) => element.text !== undefined || element.textKey !== undefined),
  z.object({
    type: z.literal('image'),
    labelKey: z.string(),
    url: z.string(),
    altLabelKey: z.string().optional(),
  }),
  z.object({
    type: z.literal('timestamp'),
    labelKey: z.string(),
    unix: z.number(),
  }),
]);

type PlatformElement = z.infer<typeof platformElementSchema>;

const getPlatformElements = (violation: Violation): PlatformElement[] => {
  if (violation.evidence?.type !== PLATFORM_EVIDENCE_TYPE) {
    return [];
  }
  return (violation.evidence.elements ?? []).flatMap((element) => {
    const result = platformElementSchema.safeParse(element);
    return result.success ? [result.data] : [];
  });
};

type EvidenceFieldProps = {
  label: string;
  value: string;
  preserveLineBreaks?: boolean;
};

const EvidenceField = ({ label, value, preserveLineBreaks = false }: EvidenceFieldProps) => (
  <div className='flex flex-col'>
    <span className='text-title-medium'>{`${label}:`}</span>
    <p
      className={`text-body-medium margin-none [word-break:break-word] ${
        preserveLineBreaks ? '[white-space:pre-line]' : ''
      }`}>
      {value}
    </p>
  </div>
);

type EvidenceImageProps = {
  url: string;
  alt?: string;
  loadingLabel: string;
};

const EvidenceImage = ({ url, alt, loadingLabel }: EvidenceImageProps) => {
  const [isLoading, setIsLoading] = useState(true);
  const handleLoaded = () => setIsLoading(false);

  return (
    <div className='flex aspect-1-1 justify-center items-center bg-shift-200 radius-medium'>
      <img
        className={`size-full [object-fit:contain] ${isLoading ? 'hidden' : ''}`}
        src={url}
        alt={alt}
        onLoad={handleLoaded}
        onError={handleLoaded}
      />
      {isLoading && (
        <ProgressCircle ariaLabel={loadingLabel} size='Medium' variant='Indeterminate' />
      )}
    </div>
  );
};

type ViolationDetailsProps = {
  violation: Violation;
  /** How the decision was made (e.g. automated or human review), when the host has it. */
  decisionMethod?: string;
  detailsUrl?: string;
};

const ViolationDetails = ({ violation, decisionMethod, detailsUrl }: ViolationDetailsProps) => {
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();

  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale ?? Locale.English, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format,
    [locale],
  );

  const reasons = Object.entries(violation.abuse_type_keys)
    .filter(([abuseType]) => !HIDDEN_ABUSE_TYPES.has(abuseType))
    .map(([abuseType, key]) =>
      key
        ? translateWithNamespace(
            TranslationNamespace.NotApproved,
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion (Keys come from endpoint)
            key as TTranslationKey<typeof TranslationNamespace.NotApproved>,
          )
        : abuseType,
    )
    .sort((a, b) => a.localeCompare(b));

  const elements = getPlatformElements(violation);
  const image = elements.find((element) => element.type === 'image');

  const contentReviewedLabel = translateWithNamespace(
    TranslationNamespace.DashboardModeration,
    'Label.ContentReviewed',
  );
  const loadingImageLabel = translateWithNamespace(
    TranslationNamespace.NotApproved,
    'Label.LoadingImage',
  );
  const reasonLabel = translateWithNamespace(TranslationNamespace.NotApproved, 'Label.Reason');
  const abuseTypeOtherLabel = translateWithNamespace(
    TranslationNamespace.NotApproved,
    'Label.AbuseType.Other',
  );
  const moderatorNoteLabel = translateWithNamespace(
    TranslationNamespace.NotApproved,
    'Label.ModeratorNote',
  );
  const reviewDateLabel = translateWithNamespace(
    TranslationNamespace.NotApproved,
    'Label.ReviewDate',
  );
  const decisionMethodLabel = translateWithNamespace(
    TranslationNamespace.NotApproved,
    'Label.DecisionMethod',
  );
  const viewDetailsLabel = translateWithNamespace(TranslationNamespace.Home, 'Label.ViewDetails');

  return (
    <div className='flex flex-col gap-medium'>
      <span className='text-title-large'>{contentReviewedLabel}</span>
      <div className='flex flex-col gap-small padding-large bg-shift-100 radius-medium'>
        {image && (
          <div className='flex flex-col gap-medium'>
            <div className='width-[50%] self-center'>
              <EvidenceImage
                url={image.url}
                alt={
                  image.altLabelKey &&
                  translateWithNamespace(
                    TranslationNamespace.AppealsPortal,
                    // oxlint-disable-next-line typescript/no-unsafe-type-assertion (Keys come from endpoint)
                    image.altLabelKey as TTranslationKey<typeof TranslationNamespace.AppealsPortal>,
                  )
                }
                loadingLabel={loadingImageLabel}
              />
            </div>
            <Divider orientation='horizontal' variant='Standard' />
          </div>
        )}
        <EvidenceField label={reasonLabel} value={reasons.join(', ') || abuseTypeOtherLabel} />
        {violation.user_note && (
          <EvidenceField
            label={moderatorNoteLabel}
            value={violation.user_note}
            preserveLineBreaks
          />
        )}
        {elements.map((element) => {
          if (element.type === 'text') {
            return (
              <EvidenceField
                key={element.labelKey}
                label={translateWithNamespace(
                  TranslationNamespace.AppealsPortal,
                  // oxlint-disable-next-line typescript/no-unsafe-type-assertion (Keys come from endpoint)
                  element.labelKey as TTranslationKey<typeof TranslationNamespace.AppealsPortal>,
                )}
                value={
                  element.text ??
                  translateWithNamespace(
                    TranslationNamespace.AppealsPortal,
                    // oxlint-disable-next-line typescript/no-unsafe-type-assertion (Keys come from endpoint)
                    (element.textKey ?? '') as TTranslationKey<
                      typeof TranslationNamespace.AppealsPortal
                    >,
                    element.textKeyParameters,
                  )
                }
                preserveLineBreaks
              />
            );
          }
          if (element.type === 'timestamp') {
            return (
              <EvidenceField
                key={element.labelKey}
                label={translateWithNamespace(
                  TranslationNamespace.NotApproved,
                  // oxlint-disable-next-line typescript/no-unsafe-type-assertion (Keys come from endpoint)
                  element.labelKey as TTranslationKey<typeof TranslationNamespace.NotApproved>,
                )}
                value={formatDate(element.unix * 1000)}
              />
            );
          }
          return null;
        })}
        <EvidenceField
          label={reviewDateLabel}
          value={formatDate(new Date(violation.create_time))}
        />
        {decisionMethod && <EvidenceField label={decisionMethodLabel} value={decisionMethod} />}
        {detailsUrl && (
          <Button
            as='a'
            href={detailsUrl}
            target='_blank'
            variant='Standard'
            size='Small'
            className='width-full'>
            <span className='text-body-medium'>{viewDetailsLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
};

export default withTranslation(ViolationDetails, [
  TranslationNamespace.Home,
  TranslationNamespace.DashboardModeration,
  TranslationNamespace.AppealsPortal,
  TranslationNamespace.NotApproved,
]);
