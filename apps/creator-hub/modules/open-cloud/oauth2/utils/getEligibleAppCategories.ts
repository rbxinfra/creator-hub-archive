import type { ScopesConfigurationResponse } from '@modules/clients/applicationAuthorization';

const OidcScopeTypes = ['openid', 'profile'];
const AccountLinkingCategory = 'account-linking-tools';

export default function getAppCategories(
  scopeConfiguration: ScopesConfigurationResponse | undefined,
): string[] {
  if (scopeConfiguration === undefined) {
    return [];
  }

  return [
    ...new Set([
      ...scopeConfiguration.scopes.flatMap((scope) => scope.categories ?? []),
      AccountLinkingCategory,
    ]),
  ].sort();
}

export const scopeSupportsAppCategory = (
  scopeConfiguration: ScopesConfigurationResponse,
  scopeType: string,
  operation: string,
  category: string,
) =>
  category === '' ||
  OidcScopeTypes.includes(scopeType) ||
  (category !== AccountLinkingCategory &&
    scopeConfiguration.scopes
      .find((scope) => scope.scopeType === scopeType && scope.operation === operation)
      ?.categories?.includes(category) === true);

export const selectedScopesSupportAppCategory = (
  scopeConfiguration: ScopesConfigurationResponse | undefined,
  allowedScopes: Record<string, Set<string>>,
  category: string,
  isFirstParty: boolean,
) => {
  if (isFirstParty || category === '' || scopeConfiguration === undefined) {
    return true;
  }

  return Object.entries(allowedScopes).every(([scopeType, operations]) =>
    [...operations].every((operation) =>
      scopeSupportsAppCategory(scopeConfiguration, scopeType, operation, category),
    ),
  );
};
