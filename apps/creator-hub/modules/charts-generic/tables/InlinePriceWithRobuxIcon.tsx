import type { FunctionComponent } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { Flex } from '@modules/miscellaneous/components/Flex';

type TInlineContentWithIconProps = {
  price: string;
};

const InlinePriceWithRobuxIcon: FunctionComponent<TInlineContentWithIconProps> = ({ price }) => {
  return (
    <Flex alignItems='center' justifyContent='flex-end' className='gap-xxsmall'>
      <Icon name='icon-filled-robux' size='Small' /> <span>{price}</span>
    </Flex>
  );
};
export default InlinePriceWithRobuxIcon;
