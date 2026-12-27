import { createContext, useCallback, useContext, type FC, type ReactNode } from 'react';
import { AccordionItem, AccordionItemContent, AccordionItemTrigger } from '@rbx/foundation-ui';

export type FilterSectionOpenState = Partial<Record<string, boolean>>;

type FilterSectionContextValue = {
  readonly openState: FilterSectionOpenState;
  readonly onOpenChange: (sectionId: string, isOpen: boolean) => void;
};

export const FilterSectionContext = createContext<FilterSectionContextValue | null>(null);

const DEFAULT_SECTION_OPEN = true;

export type PersistedFilterSectionProps = {
  readonly children: ReactNode;
  readonly defaultOpen?: boolean;
  readonly label: ReactNode;
  readonly sectionId: string;
};

export const PersistedFilterSection: FC<PersistedFilterSectionProps> = ({
  children,
  defaultOpen = DEFAULT_SECTION_OPEN,
  label,
  sectionId,
}) => {
  const context = useContext(FilterSectionContext);
  if (context === null) {
    throw new Error('PersistedFilterSection must be used within a FilterDrawer');
  }
  const { onOpenChange, openState } = context;
  const isOpen = openState[sectionId] ?? defaultOpen;
  const handleOpenChange = useCallback(
    (nextIsOpen: boolean) => {
      onOpenChange(sectionId, nextIsOpen);
    },
    [onOpenChange, sectionId],
  );

  return (
    <AccordionItem isOpen={isOpen} onOpenChange={handleOpenChange}>
      <AccordionItemTrigger>{label}</AccordionItemTrigger>
      <AccordionItemContent className='flex flex-col gap-large width-full'>
        {children}
      </AccordionItemContent>
    </AccordionItem>
  );
};
