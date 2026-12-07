import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { isAgenticAccessEnabled } from '@generated/flags/creatorPlatform';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import type { NestedSettingsItem } from '../components/NestedSettingsHomeContainer';
import { getAgenticAccessNavigationCopy } from '../container/agentic-access/useAgenticAccessCopy';
import { getEligibilityNavigationSubitems } from './getEligibilityNavigationSubitems';

export default function useEligibilityNavigationItems() {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { ready, value } = useFlag(isAgenticAccessEnabled);
  return useMemo(() => {
    const items: NestedSettingsItem[] = getEligibilityNavigationSubitems(true).map((item) => ({
      key: item.key,
      title: translate(item.title),
      content: translate(item.content),
    }));
    if (ready && value && process.env.buildTarget !== 'luobu') {
      const { title, description } = getAgenticAccessNavigationCopy(tPendingTranslation);
      items.push({ key: 'agentic-access', title, content: description });
    }
    return items;
  }, [translate, ready, value, tPendingTranslation]);
}
