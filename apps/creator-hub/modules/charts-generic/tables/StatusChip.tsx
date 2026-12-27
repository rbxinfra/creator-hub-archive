import type { FC } from 'react';
import { useMemo } from 'react';
import { Badge, Icon } from '@rbx/foundation-ui';
import { BlockIcon } from '@rbx/ui';
import { Flex } from '@modules/miscellaneous/components/Flex';
import type { TDotStatus, TIconStatus, TStatus } from './types/GenericTableType';
import { Status } from './types/GenericTableType';

const dotColors: Record<TDotStatus['color'], string> = {
  primary: 'bg-[var(--color-extended-blue-800)]',
  secondary: 'bg-system-neutral',
  info: 'bg-[var(--color-extended-blue-700)] dark:bg-[var(--color-extended-blue-500)]',
  error: 'bg-system-alert',
  success: 'bg-system-success',
  warning: 'bg-system-warning',
};

type IconStatusChipProps = { status: TIconStatus };
const IconStatusChip: FC<IconStatusChipProps> = ({ status }) => {
  const { preset, label } = status;

  const icon = useMemo(() => {
    switch (preset) {
      case Status.Success:
        return (
          <Icon name='icon-regular-circle-check' size='Small' className='content-system-success' />
        );
      case Status.Warning:
        return <Icon name='icon-regular-clock' size='Small' className='content-system-warning' />;
      case Status.Error:
        return (
          <Icon
            name='icon-regular-triangle-exclamation'
            size='Small'
            className='content-system-alert'
          />
        );
      case Status.Disabled:
        return <BlockIcon color='disabled' fontSize='small' />;
      default: {
        const exhaustiveCheck: never = preset;
        throw new Error(`Unhandled preset: ${JSON.stringify(exhaustiveCheck)}`);
      }
    }
  }, [preset]);

  return (
    <Flex
      alignItems='center'
      gap={4}
      className='inline-flex bg-surface-300 padding-[var(--size-150)] radius-small'>
      {icon}
      <span className='text-label-medium ![font-weight:var(--font-weight-700)]'>{label}</span>
    </Flex>
  );
};

type DotStatusChipProps = { status: TDotStatus };
const DotStatusChip: FC<DotStatusChipProps> = ({ status }) => {
  const { color: themeColor, label } = status;
  return (
    <Flex
      alignItems='center'
      gap={6}
      className='inline-flex bg-surface-300 padding-[var(--size-150)] radius-small'>
      <div className={`size-200 radius-circle ${dotColors[themeColor]}`} />
      <span className='text-label-medium ![font-weight:var(--font-weight-700)]'>{label}</span>
    </Flex>
  );
};

type StatusChipProps = { status: TStatus };
const StatusChip: FC<StatusChipProps> = ({ status }) => {
  const { chipType } = status;
  switch (chipType) {
    case 'icon':
      return <IconStatusChip status={status} />;
    case 'dot':
      return <DotStatusChip status={status} />;
    case 'badge': {
      const { variant, label, icon } = status;
      return <Badge variant={variant} label={label} icon={icon} />;
    }
    default: {
      const exhaustiveCheck: never = chipType;
      throw new Error(`Unhandled status chipType: ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
};

export default StatusChip;
