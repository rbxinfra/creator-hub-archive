import { createCustomSettings } from '@modules/settings/implementations/createCustomSettings';
import type { ContentLicensingCustomSettings } from './ContentLicensingCustomSettingsManager';
import ContentLicensingCustomSettingsManager from './ContentLicensingCustomSettingsManager';

const contentLicensingCustomSettingsManager = new ContentLicensingCustomSettingsManager();

const { CustomSettingsProvider } = createCustomSettings<ContentLicensingCustomSettings>(
  contentLicensingCustomSettingsManager,
);

export { CustomSettingsProvider as ContentLicensingCustomSettingsProvider };
