import type { V2UserChannelGetRequest } from '@rbx/client-clientsettings/v2';
import { ChannelApi } from '@rbx/client-clientsettings/v2';
import { createClientConfiguration } from './utils/createClientConfiguration';

const channelApi = new ChannelApi(createClientConfiguration('clientsettings', 'bedev1'));

export enum EClientBinaryType {
  RCCService = 'RCCService',
  WindowsPlayer = 'WindowsPlayer',
  WindowsStudio = 'WindowsStudio64',
  MacPlayer = 'MacPlayer',
  MacStudio = 'MacStudio',
  WindowsStudioCJV = 'WindowsStudio64CJV',
  MacStudioCJV = 'MacStudioCJV',
  WindowsPlayerCJV = 'WindowsPlayerCJV',
  MacPlayerCJV = 'MacPlayerCJV',
}

export const channelClient = {
  getUserChannel: (binaryType: EClientBinaryType) => {
    const request: V2UserChannelGetRequest = {
      binaryType,
    };

    return channelApi.v2UserChannelGet(request);
  },
};
