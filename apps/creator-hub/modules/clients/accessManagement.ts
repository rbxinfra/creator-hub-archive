import { AccessManagementAPIApi } from '@rbx/client-access-management-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const accessManagementApi = new AccessManagementAPIApi(
  createClientConfiguration('access-management', 'bedev2'),
);

export const AccessManagementClient = { accessManagementApi };
