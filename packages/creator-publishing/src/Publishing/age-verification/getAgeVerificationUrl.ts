export function getAgeVerificationUrl(): string {
  return `https://www.${process.env.robloxSiteDomain}/my/account?ageVerification#!/info`;
}
