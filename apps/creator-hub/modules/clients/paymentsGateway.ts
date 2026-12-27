import { ProductsApi } from '@rbx/client-payments-gateway-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type { PreferentialRateProduct } from '@rbx/client-payments-gateway-api/v1';

const productsApi = new ProductsApi(createClientConfiguration('payments-gateway', 'bedev2'));

export const PaymentsGatewayClient = { productsApi };
