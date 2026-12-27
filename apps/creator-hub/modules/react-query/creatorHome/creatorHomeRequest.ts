import type { GroupsListGroupsRequest } from '@rbx/client-creator-home-api/v1';
import { CreatorHomeClient } from '@modules/clients/creatorHome';

const getGroupsList = (requestParameters?: GroupsListGroupsRequest) => {
  return CreatorHomeClient.groupsApi.groupsListGroups(requestParameters);
};

export default getGroupsList;
