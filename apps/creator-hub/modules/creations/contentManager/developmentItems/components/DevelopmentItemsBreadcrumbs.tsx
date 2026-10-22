import type { FunctionComponent, MouseEvent } from 'react';
import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { Breadcrumbs } from '@rbx/foundation-ui';
import type { TBreadcrumbItem } from '@rbx/foundation-ui';
import useDevelopmentItemsInventoryTranslations from '../useDevelopmentItemsInventoryTranslations';

export type DevelopmentItemsBreadcrumbsProps = {
  creationsHref: string;
  creationsLabel: string;
  currentLabel: string;
};

/** Shown in the layout header in place of the page title, which moves into the page. */
const DevelopmentItemsBreadcrumbs: FunctionComponent<DevelopmentItemsBreadcrumbsProps> = ({
  creationsHref,
  creationsLabel,
  currentLabel,
}) => {
  const router = useRouter();
  const translations = useDevelopmentItemsInventoryTranslations();
  const items = useMemo<TBreadcrumbItem[]>(
    () => [
      {
        href: creationsHref,
        label: creationsLabel,
        onClick: (event: MouseEvent) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
          }
          event.preventDefault();
          void router.push(creationsHref);
        },
      },
      { label: currentLabel },
    ],
    [creationsHref, creationsLabel, currentLabel, router],
  );

  return (
    <Breadcrumbs
      ariaLabel={translations.breadcrumbs}
      expansionAriaLabel={translations.showHiddenBreadcrumbs}
      items={items}
    />
  );
};

export default DevelopmentItemsBreadcrumbs;
