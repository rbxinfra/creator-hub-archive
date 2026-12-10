import type { NextRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { isApiKeyPrefillEnabled } from '@generated/flags/openCloud';
import { hasPrefillQuery } from '../../api-keys/hooks/usePrefillLinkSource';
import CredentialsTabsStates from '../enums/CredentialsTabsStates';

/** Keeps the layout heading and content on the same tab without taking over while the flag loads. */
export default function useCredentialsTab(query: NextRouter['query']): CredentialsTabsStates {
  const { ready, value } = useFlag(isApiKeyPrefillEnabled);
  if (ready && value && process.env.buildTarget !== 'luobu' && hasPrefillQuery(query)) {
    return CredentialsTabsStates.ApiKeysTab;
  }
  return query.activeTab === CredentialsTabsStates.OAuthTab
    ? CredentialsTabsStates.OAuthTab
    : CredentialsTabsStates.ApiKeysTab;
}
