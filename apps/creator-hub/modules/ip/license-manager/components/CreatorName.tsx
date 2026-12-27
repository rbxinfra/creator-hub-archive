import type { FunctionComponent } from 'react';
import { useFlag } from '@rbx/flags';
import { Icon, VisuallyHidden, clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { isCreatorVerifiedBadgeEnabled } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getCreatorDisplayName, normalizeCreatorType } from '../utils/creatorName';

export interface CreatorNameProps {
  /** Raw creator name, without an @ prefix. */
  creatorName: string;
  /**
   * User, Group, or the raw API value. Users render as `@name`. A missing type leaves the name
   * unprefixed, which covers translated fallbacks such as "Unknown".
   */
  creatorType?: string | number;
  /** The caller decides this from data it already has, or from its own badge lookup. */
  hasVerifiedBadge?: boolean;
  className?: string;
  textClassName?: string;
}

/**
 * Creator attribution with the verification badge beside the name.
 */
const CreatorName: FunctionComponent<CreatorNameProps> = ({
  creatorName,
  creatorType,
  hasVerifiedBadge = false,
  className,
  textClassName,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { ready: isVerifiedBadgeFlagReady, value: isVerifiedBadgeEnabled } = useFlag(
    isCreatorVerifiedBadgeEnabled,
  );
  const name = getCreatorDisplayName(normalizeCreatorType(creatorType), creatorName);

  if (name.length === 0) {
    return null;
  }

  const showVerifiedBadge = isVerifiedBadgeFlagReady && isVerifiedBadgeEnabled && hasVerifiedBadge;

  const verifiedLabel = translate(
    translationKey('Label.VerifiedCreator', TranslationNamespace.AgreementsManager),
  );

  return (
    <span className={clsx('flex items-center gap-xsmall min-width-0 max-width-full', className)}>
      <span className={clsx('min-width-0 text-truncate-end', textClassName)}>{name}</span>
      {showVerifiedBadge && (
        <>
          <Icon
            name='icon-filled-verified-mono'
            size='Small'
            // The glyph is a mask filled from currentColor, so a parent link's
            // color replaces the badge blue. Pin the fill to the link token.
            className='!content-link ![background-color:var(--color-content-link)]'
          />
          <VisuallyHidden>{verifiedLabel}</VisuallyHidden>
        </>
      )}
    </span>
  );
};

export default CreatorName;
