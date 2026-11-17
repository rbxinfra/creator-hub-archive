import type { FunctionComponent, PropsWithChildren } from 'react';

/*
  Important so it wins over the `font` shorthand in Foundation `text-*` tokens,
  which also resets font-family.
*/
export const DISPLAY_FONT_CLASS = '![font-family:Builder_Extended,Builder_Sans,sans-serif]';

const BALANCE_CLASS = `text-heading-large content-emphasis ${DISPLAY_FONT_CLASS}`;
/* Leading currency symbol (e.g. `$`, `US$`) directly followed by the amount. */
const LEADING_CURRENCY_SYMBOL = /^([^\d\s]+)\s?(\d.*)$/u;

const BalanceNumber: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const match = typeof children === 'string' ? LEADING_CURRENCY_SYMBOL.exec(children) : null;

  if (!match) {
    return <span className={BALANCE_CLASS}>{children}</span>;
  }

  const [, symbol, amount] = match;
  return (
    <span className={`inline-flex items-baseline gap-xsmall ${BALANCE_CLASS}`}>
      <span>{symbol}</span>
      <span>{amount}</span>
    </span>
  );
};

export default BalanceNumber;
