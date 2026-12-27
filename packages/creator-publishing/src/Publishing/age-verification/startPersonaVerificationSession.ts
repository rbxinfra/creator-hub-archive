import { BaseAPI, ResponseError } from '@rbx/clients-core';
import { createClientConfiguration } from '../../clients/createClientConfiguration';
import type { TAgeVerificationMethod } from './getAgeVerificationUrl';

export type TPersonaVerificationSession = {
  sessionIdentifier?: string;
  sessionToken?: string;
  verificationLink?: string;
  daysUntilNextVerification?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readString = (record: Record<string, unknown>, key: string): string | undefined => {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
};

const readNumber = (record: Record<string, unknown>, key: string): number | undefined => {
  const value = record[key];
  return typeof value === 'number' ? value : undefined;
};

class PersonaVerificationApi extends BaseAPI {
  start(method: TAgeVerificationMethod): Promise<TPersonaVerificationSession> {
    return this.request({
      path: '/v1/persona-id-verification/start-verification',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        generateLink: true,
        ageEstimation: method === 'facialAge',
        parentVerification: false,
      },
    }).then(async (response) => {
      if (!response.ok) {
        throw new ResponseError(response, 'Failed to start age verification');
      }
      const data: unknown = await response.json();
      if (!isRecord(data)) {
        throw new Error('Failed to start age verification');
      }
      return {
        sessionIdentifier: readString(data, 'sessionIdentifier'),
        sessionToken: readString(data, 'sessionToken'),
        verificationLink: readString(data, 'verificationLink'),
        daysUntilNextVerification: readNumber(data, 'daysUntilNextVerification'),
      };
    });
  }
}

let api: PersonaVerificationApi | undefined;

/** Starts a Persona inquiry. The generated client does not include this route. */
export function startPersonaVerificationSession(
  method: TAgeVerificationMethod,
): Promise<TPersonaVerificationSession> {
  api ??= new PersonaVerificationApi(
    createClientConfiguration('age-verification-service', 'bedev2'),
  );
  return api.start(method);
}
