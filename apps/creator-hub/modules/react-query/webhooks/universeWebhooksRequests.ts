import type { WebhookConfiguration } from '@rbx/client-webhook-configuration-gateway/v1';
import { WebhookConfigurationApi } from '@rbx/client-webhook-configuration-gateway/v1';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';
import type { Webhook } from './webhooksRequests';

const configuration = createClientConfiguration('webhook-configuration', 'bedev2');

const webhookConfigurationApi = new WebhookConfigurationApi(configuration);

export const fetchUniverseWebhooks = async ({
  universeId,
}: {
  universeId: number;
}): Promise<Webhook[]> => {
  const { webhookConfigurations } =
    await webhookConfigurationApi.webhookConfigurationGetWebhookConfigurationsByUniverseId({
      universeId,
    });
  return webhookConfigurations.map(({ webhookConfiguration, webhookConfigurationId }) => ({
    ...webhookConfiguration,
    id: webhookConfigurationId,
  }));
};

export const createUniverseWebhook = async ({
  universeId,
  webhookConfiguration,
}: {
  universeId: number;
  webhookConfiguration: WebhookConfiguration;
}): Promise<Webhook> => {
  const response =
    await webhookConfigurationApi.webhookConfigurationCreateWebhookConfigurationForUniverse({
      universeId,
      webhookConfigurationCreateWebhookConfigurationForUserRequest: { webhookConfiguration },
    });
  return {
    ...response.webhookConfiguration,
    id: response.webhookConfigurationId,
  };
};

export const updateUniverseWebhook = async ({
  webhookId,
  webhookConfiguration,
}: {
  webhookId: string;
  webhookConfiguration: WebhookConfiguration;
}): Promise<Webhook> => {
  const response = await webhookConfigurationApi.webhookConfigurationUpdateWebhookConfiguration({
    webhookConfigurationId: webhookId,
    webhookConfigurationUpdateWebhookConfigurationRequest: { webhookConfiguration },
  });
  return {
    ...response.webhookConfiguration,
    id: response.webhookConfigurationId,
  };
};

export const deleteUniverseWebhook = async (webhookConfigurationId: string): Promise<void> => {
  await webhookConfigurationApi.webhookConfigurationDeleteWebhookConfiguration({
    webhookConfigurationId,
  });
};
