import { MarketplaceFeePercentForRobuxSubscriptions } from '../constants/CreateSubscriptionRegisterConstants';

// The ledger rounds the marketplace fee down and pays the creator the remainder,
// so 49 Robux pays out 35, not floor(49 * 0.7) = 34.
export default function getRobuxSubscriptionPayout(priceInRobux: number): number {
  return (
    priceInRobux - Math.floor((priceInRobux * MarketplaceFeePercentForRobuxSubscriptions) / 100)
  );
}
