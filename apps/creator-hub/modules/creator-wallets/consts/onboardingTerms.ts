/**
 * Versions of the documents a creator accepts in the TermsAndConditions step.
 * The onboarding service stores them and its KYC gate requires the versions
 * it currently expects, so these must change together with the server's
 * required versions when legal publishes new documents. The document text
 * shown in the step is placeholder copy until legal provides it.
 */
export const CreatorWalletTermsVersion = 'creator-wallet-terms@1';

export const AirwallexConnectedAccountAgreementVersion = 'airwallex-caa@1';

/** The combined version the onboarding service stores on the draft once both documents are accepted. */
export const AcceptedOnboardingTermsVersion = `${CreatorWalletTermsVersion};${AirwallexConnectedAccountAgreementVersion}`;
