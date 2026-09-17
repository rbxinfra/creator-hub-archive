import onboardingFormSchemaJson from '../consts/OnboardingFormJson.json';

/**
 * Keep authored JSON untrusted until OnboardingForm validates it. This ensures
 * malformed deploy-time content cannot enter the renderer as a typed schema.
 */
const onboardingFormSchema: unknown = onboardingFormSchemaJson;

export default onboardingFormSchema;
