import { Audience } from '../../common/audiences';

export { Audience };

export enum Privacy {
  Private = 'Private',
  Public = 'Public',
  PublicConnections = 'PublicConnections',
}

export type ConfigureExperienceFormType = {
  name: string;
  description: string;
  /**
   * Undefined when the Develop API omits the field, which means the backend flag is off and the
   * control must stay hidden. An empty string means the flag is on with no stored text.
   */
  promotionalText?: string;
  genre: string;
  subgenre: string;
  privacy: Privacy;
  audiences?: Audience[];
  isStudioAccessToApisAllowed: boolean;
  isMeshTextureApiAccessAllowed: boolean;
  isReleaseStatusEnabled?: boolean;
  playerHostedEventsEnabled?: boolean;
};

export type UniverseConfiguration = ConfigureExperienceFormType & { id: number };
