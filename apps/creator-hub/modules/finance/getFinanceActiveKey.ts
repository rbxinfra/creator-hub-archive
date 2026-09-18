const TAXES_ROUTE = '/dashboard/devex/taxes';
const ROBLOX_CASH_ROUTE = '/dashboard/roblox-cash';

const getFinanceActiveKey = (pathname: string): string => {
  if (pathname === TAXES_ROUTE || pathname.startsWith(`${TAXES_ROUTE}/`)) {
    return 'taxes';
  }

  if (pathname === ROBLOX_CASH_ROUTE || pathname.startsWith(`${ROBLOX_CASH_ROUTE}/`)) {
    return 'roblox-cash';
  }

  const segments = pathname.split('/');
  return segments[segments.length - 1] ?? '';
};

export default getFinanceActiveKey;
