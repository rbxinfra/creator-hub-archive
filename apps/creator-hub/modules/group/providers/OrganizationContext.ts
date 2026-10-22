import { createContext } from 'react';
import type { Organization } from '@modules/clients/organizationApi';

export interface OrganizationContextValue {
  isOrganizationRefreshRequired: boolean;
  organization: Organization | null | undefined;
  refreshOrganization: () => void;
  isOrganizationLoading: boolean;
}

const OrganizationContext = createContext<OrganizationContextValue>({
  isOrganizationRefreshRequired: false,
  organization: undefined,
  refreshOrganization: () => ({}),
  isOrganizationLoading: false,
});
OrganizationContext.displayName = 'Organization';

export default OrganizationContext;
