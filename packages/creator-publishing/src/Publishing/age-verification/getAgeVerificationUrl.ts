export type TAgeVerificationMethod = 'facialAge' | 'id';

export function getAgeVerificationUrl(): string {
  return `https://www.${process.env.robloxSiteDomain}/my/account?ageVerification#!/info`;
}

export function getIdVerificationUrl(): string {
  return `https://www.${process.env.robloxSiteDomain}/my/account?idVerification#!/info`;
}
