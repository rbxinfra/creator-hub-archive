import type { NextRouter } from 'next/router';
import { hasPrefillQuery } from '../../api-keys/hooks/usePrefillLinkSource';
import CredentialsTabsStates from '../enums/CredentialsTabsStates';

/** Keeps the layout heading and content on the same tab for setup links. */
export default function useCredentialsTab(query: NextRouter['query']): CredentialsTabsStates {
  if (process.env.buildTarget !== 'luobu' && hasPrefillQuery(query)) {
    return CredentialsTabsStates.ApiKeysTab;
  }
  return query.activeTab === CredentialsTabsStates.OAuthTab
    ? CredentialsTabsStates.OAuthTab
    : CredentialsTabsStates.ApiKeysTab;
}
