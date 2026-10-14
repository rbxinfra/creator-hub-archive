import {
  CreatorHomeContentApi,
  GroupsApi,
  SignalsApi,
  UserScreenApi,
} from '@rbx/client-creator-home-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('creator-home-api', 'bedev2');
const userScreenApi = new UserScreenApi(configuration);
const groupsApi = new GroupsApi(configuration);
const creatorHomeContentApi = new CreatorHomeContentApi(configuration);
const signalsApi = new SignalsApi(configuration);

export const CreatorHomeClient = {
  groupsApi,
  userScreenApi,
  creatorHomeContentApi,
  signalsApi,
};
