import { useContext } from 'react';
import { useFlag } from '@rbx/flags';
import { isIphInGameSalesAvatarMarketplaceSalesLicenseCreationEnabled } from '@generated/flags/contentLicensing';
import { AccountContext } from '../../../components/AccountProvider';

type AllowlistEnvironment = NodeJS.ProcessEnv['targetEnvironment'];

const SITETEST1_ALLOWLISTED_RIGHT_HOLDERS = ['99b11ba1-28da-496b-aa99-eed45b999aa8'];

const PRODUCTION_ALLOWLISTED_RIGHT_HOLDERS = [
  '4c91e00a-0548-4fe6-aaaf-329172eeefae',
  '2c21d134-4ce3-404e-aead-0ef92ee39713',
  '8b9f54f7-96d8-4b1c-a09b-3bcbaa1268a0',
  '0a607fcd-6aea-4bc4-b050-052e776ff2a8',
  'daefe94e-32b8-4799-b32b-145dd234d8e5',
  'bcd27111-5fb7-46f0-8d30-c2db91b5d4aa',
  'd133f8fa-242c-423a-96f9-aef7ff49227d',
  'e01a7ef4-76f1-4880-8205-bae6c7018f4c',
  '9df9445b-a2dd-4b7f-a43c-ea9abb73ea8b',
  '54930a44-76b9-404c-ac5c-17bb7f1bd90c',
  '292a487d-427a-48e6-a4c0-0086df406322',
  '245e4d05-1132-454b-aae0-35e1fba7c366',
  '0fc81a4a-90c0-4493-8ea7-fac22f5cbd19',
  'dcb91fe7-3296-4d26-89ac-61480e5cba0c',
  '6956034b-f4bb-4a14-ad12-aa275c778c17',
  '89a1cfd3-1abd-45ef-a02d-c8143c8b3eee',
];

/** Rights-holder account IDs that can create Collaboration licenses while the global flag is off. This is a workaround to allow specific rights holders to use the collab feature.*/
export const IPH_COLLAB_LICENSE_CREATION_ALLOWLISTED_ACCOUNT_IDS_BY_ENVIRONMENT: Record<
  AllowlistEnvironment,
  ReadonlySet<string>
> = {
  sitetest3: new Set<string>(),
  sitetest2: new Set<string>(),
  sitetest1: new Set<string>(SITETEST1_ALLOWLISTED_RIGHT_HOLDERS),
  production: new Set<string>(PRODUCTION_ALLOWLISTED_RIGHT_HOLDERS),
};

export const isIphCollabLicenseCreationAllowlisted = (
  accountId: string | undefined,
  environment: AllowlistEnvironment = process.env.targetEnvironment,
): boolean =>
  accountId !== undefined &&
  IPH_COLLAB_LICENSE_CREATION_ALLOWLISTED_ACCOUNT_IDS_BY_ENVIRONMENT[environment].has(accountId);

/**
 * Collaboration license creation is available when the global IP-holder creation flag is on,
 * or when the current rights account is on the allowlist for this environment.
 */
const useCollabCreationEnabled = (): {
  isCollabLicenseCreationFlagReady: boolean;
  isCollabLicenseCreationEnabled: boolean;
} => {
  const { account } = useContext(AccountContext) ?? {};
  const { ready: isCreationFlagReady, value: creationFlagValue } = useFlag(
    isIphInGameSalesAvatarMarketplaceSalesLicenseCreationEnabled,
  );

  return {
    isCollabLicenseCreationFlagReady: isCreationFlagReady,
    isCollabLicenseCreationEnabled:
      (creationFlagValue ?? false) || isIphCollabLicenseCreationAllowlisted(account?.id),
  };
};

export default useCollabCreationEnabled;
