import { AuthenticationApi } from '@rbx/client-auth/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const authenticationApi = new AuthenticationApi(createClientConfiguration('auth', 'bedev1'));

export const AuthClient = { authenticationApi };
