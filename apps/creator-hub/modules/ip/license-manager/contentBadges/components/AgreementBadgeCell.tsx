import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import type { HydratedListAgreementResponse } from '@rbx/client-content-licensing-api/v1';
import { Locale, useLocalization } from '@rbx/intl';
import {
  getAgreementBadgeCounts,
  licenseSupportsBadges,
  listsAgreementBadges,
} from '../contentBadges';
import { useContentBadgeCopy } from '../hooks/useContentBadgeCopy';

interface AgreementBadgeCellProps {
  agreement: HydratedListAgreementResponse;
}

/**
 * How many of an agreement's creations show each badge, such as "1 Official, 10 Licensed", for the
 * agreements tables. Shows "None" when badges don't apply to the license type, and stays empty when
 * the list response is missing the counts rather than guessing.
 */
const AgreementBadgeCell: FunctionComponent<AgreementBadgeCellProps> = ({ agreement }) => {
  const { countLabels, noBadgeLabel, noneLabel } = useContentBadgeCopy();
  const { locale } = useLocalization();
  // Intl.ListFormat rejects zh-CJV (Locale.SimplifiedChineseJV).
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const listFormat = useMemo(
    () => new Intl.ListFormat(resolvedLocale, { style: 'narrow', type: 'conjunction' }),
    [resolvedLocale],
  );
  const licenseType = agreement.license?.licenseType;
  if (!licenseSupportsBadges(licenseType)) {
    return <span className='text-body-medium content-muted text-no-wrap'>{noneLabel}</span>;
  }

  const badgeCounts = listsAgreementBadges(agreement.status, licenseType)
    ? getAgreementBadgeCounts(agreement)
    : [];

  if (!badgeCounts) {
    return null;
  }
  if (badgeCounts.length === 0) {
    return <span className='text-body-medium content-muted text-no-wrap'>{noBadgeLabel}</span>;
  }

  return (
    <span className='text-body-medium content-default text-no-wrap'>
      {listFormat.format(badgeCounts.map(({ badge, count }) => countLabels[badge](count)))}
    </span>
  );
};

export default AgreementBadgeCell;
