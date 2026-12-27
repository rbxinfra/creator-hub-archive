import type CustomSettingsManager from '@modules/settings/interfaces/CustomSettingsManager';

export type ContentLicensingCustomSettings = Record<string, never>;

export default class ContentLicensingCustomSettingsManager implements CustomSettingsManager<ContentLicensingCustomSettings> {
  name?: string | undefined;

  defaultSettings: Readonly<ContentLicensingCustomSettings>;

  constructor() {
    this.name = 'ContentLicensingCustomSettings';
    this.defaultSettings = {};
  }

  getSettings(): Promise<ContentLicensingCustomSettings> {
    return Promise.resolve(this.defaultSettings);
  }
}
