import { useContext } from 'react';
import organizationContext, {
  type OrganizationContextValue,
} from '../providers/OrganizationContext';

export default function useCurrentOrganization(): OrganizationContextValue {
  return useContext(organizationContext);
}
