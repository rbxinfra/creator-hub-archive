import { useTranslation } from '@rbx/intl';

interface SplitBarProps {
  percentages: number[];
  names: string[];
}

// Map each segment to a fixed Foundation fill by its translation key so colors stay stable
// regardless of order (e.g. when the green IP Holder Share segment is prepended for licensed
// items). Falls back to position-based colors for any other segment.
const BG_CLASS_BY_NAME_KEY: Record<string, string> = {
  'Label.IPHolderShare': 'bg-system-success',
  'Label.YourShare': 'bg-action-emphasis',
  'Label.Experiences': 'bg-system-neutral',
  'Label.Roblox': 'bg-shift-300',
};

const FALLBACK_BG_CLASSES = [
  'bg-action-emphasis',
  'bg-system-neutral',
  'bg-system-contrast',
  'bg-system-warning',
];

function getBgClass(index: number, nameLabel: string): string {
  return BG_CLASS_BY_NAME_KEY[nameLabel] ?? FALLBACK_BG_CLASSES[index] ?? 'bg-system-neutral';
}

function SplitBar(props: SplitBarProps) {
  const { percentages, names } = props;
  const { translate } = useTranslation();

  return (
    <div className='width-full radius-medium stroke-standard stroke-muted padding-[30px]'>
      <div className='flex flex-row gap-small width-full [height:6px] [border-radius:4px] clip'>
        {percentages.map((percentage, index) => (
          <div
            key={`${names[index]}-${percentage}`}
            className={getBgClass(index, names[index])}
            style={{ width: `${percentage}%` }}
            title={`${translate(names[index])} (${percentages[index]}%)`}
          />
        ))}
      </div>
      <div className='flex flex-row [flex-wrap:wrap] justify-end gap-medium width-full margin-top-[16px]'>
        {names.map((name, index) => (
          <div key={name} className='flex items-center gap-xsmall'>
            <div
              className={`${getBgClass(index, name)} size-[12px] shrink-0 [border-radius:4px]`}
            />
            <span className='text-body-medium'>{`${translate(name)} (${percentages[index]}%)`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SplitBar;
