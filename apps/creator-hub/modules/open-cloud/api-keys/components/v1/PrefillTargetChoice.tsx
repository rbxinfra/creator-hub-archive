import { useCallback, useContext, useMemo, useState } from 'react';
import { SearchCreatorType } from '@rbx/client-universes-api/v1';
import type { TTranslationKey } from '@rbx/intl';
import { useTranslation } from '@rbx/intl';
import { Button, Chip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useScopeFormState from '../../hooks/useScopeFormState';
import useScopeSystem from '../../hooks/useScopeSystem';
import { ScopesContext } from '../../providers/ScopesProvider';
import type { PrefillChoice, PrefillPending, PrefillPicks } from '../../utils/prefillLink';
import TargetPartSearch from './TargetPartSearch';

interface PrefillTargetChoiceProps {
  pending: PrefillPending[];
  creatorTargetId?: number;
  /** Called on Done with every product's picks. A product left empty is an empty list. */
  onComplete: (picks: PrefillPicks) => void;
}

const emptyPicks: string[] = [];

type AddPick = (product: string, choose: PrefillChoice, id: string) => void;
type RemovePick = (product: string, id: string) => void;

const SelectedTarget = ({
  product,
  id,
  name,
  onRemove,
}: {
  product: string;
  id: string;
  name: string;
  onRemove: RemovePick;
}) => {
  const onDelete = useCallback(() => onRemove(product, id), [id, onRemove, product]);
  return <Chip label={name} onDelete={onDelete} />;
};

const ProductChoice = ({
  product,
  entries,
  creatorTargetId,
  selected,
  names,
  onAdd,
  onRemove,
}: {
  product: string;
  entries: PrefillPending[];
  creatorTargetId?: number;
  selected: string[];
  names: Record<string, string>;
  onAdd: AddPick;
  onRemove: RemovePick;
}) => {
  const { productsMap } = useContext(ScopesContext);
  const { translateWithNamespace } = useTranslation();
  const productTranslationKey = productsMap?.[product]?.translationKey;
  const productLabel = productTranslationKey
    ? translateWithNamespace(
        TranslationNamespace.ScopeSystem,
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the scopes API supplies keys from this namespace
        productTranslationKey as TTranslationKey<typeof TranslationNamespace.ScopeSystem>,
      )
    : product;
  // Every scope type in a product shares its first target part.
  const { choose } = entries[0];
  const onChange = useCallback(
    (id: string) => onAdd(product, choose, id),
    [choose, onAdd, product],
  );

  return (
    <section aria-label={productLabel} className='flex flex-col gap-small width-full'>
      <span className='text-title-medium'>{productLabel}</span>
      <div className='flex flex-row wrap gap-xsmall'>
        {entries.flatMap((entry) =>
          entry.operations.map((operation) => (
            <Chip
              key={`${entry.scopeType}:${operation}`}
              size='small'
              variant='outlined'
              label={`${entry.scopeType}:${operation}`}
            />
          )),
        )}
      </div>
      <TargetPartSearch
        targetPartName={choose}
        creatorType={SearchCreatorType.User}
        creatorTargetId={creatorTargetId}
        selectedIds={selected}
        onChange={onChange}
      />
      {selected.length > 0 && (
        <div className='flex flex-row wrap gap-xsmall'>
          {selected.map((id) => (
            <SelectedTarget
              key={id}
              product={product}
              id={id}
              name={names[`${choose}:${id}`] ?? id}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}
    </section>
  );
};

/**
 * Asks for targets once per product with blank targets in a setup link, so each product can use different
 * experiences or creators. Every pick gets all of its product's blank entries. Replaces the permission editor until
 * done, so no product can default to all resources.
 */
const PrefillTargetChoice = ({
  pending,
  creatorTargetId,
  onComplete,
}: PrefillTargetChoiceProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { getScopeTypeProductName } = useScopeSystem();
  const { getResource } = useScopeFormState();
  const [picks, setPicks] = useState<PrefillPicks>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const choices = useMemo(() => {
    const byProduct = new Map<string, PrefillPending[]>();
    pending.forEach((entry) => {
      const product = getScopeTypeProductName(entry.scopeType);
      const entries = byProduct.get(product) ?? [];
      entries.push(entry);
      byProduct.set(product, entries);
    });
    return Array.from(byProduct, ([product, entries]) => ({ product, entries }));
  }, [getScopeTypeProductName, pending]);

  const addPick = useCallback(
    (product: string, choose: PrefillChoice, id: string) => {
      setPicks((prev) => {
        const current = prev[product] ?? [];
        return current.includes(id) ? prev : { ...prev, [product]: [...current, id] };
      });
      // The search caches the picked name, so this resolves without a request. The chip shows the ID until then.
      void getResource(choose, id)
        .then((resource) => {
          const name = resource?.name;
          if (name) {
            setNames((prev) => ({ ...prev, [`${choose}:${id}`]: name }));
          }
        })
        .catch(() => {});
    },
    [getResource],
  );

  const removePick = useCallback((product: string, id: string) => {
    setPicks((prev) => ({
      ...prev,
      [product]: (prev[product] ?? []).filter((each) => each !== id),
    }));
  }, []);

  const onDone = useCallback(() => {
    // A product left empty is skipped
    onComplete(Object.fromEntries(choices.map(({ product }) => [product, picks[product] ?? []])));
  }, [choices, onComplete, picks]);

  return (
    <div className='flex flex-col gap-large width-full'>
      <span className='text-body-medium'>
        {tPendingTranslation(
          'Choose one or more targets for these permissions. Rows left empty are skipped.',
          'Instructions above the target choices for permissions from a setup link; a row with no target chosen leaves its permissions out of the key',
          translationKey('Description.PrefillChooseTargets', TranslationNamespace.OpenCloud),
        )}
      </span>
      {choices.map(({ product, entries }) => (
        <ProductChoice
          key={product}
          product={product}
          entries={entries}
          creatorTargetId={creatorTargetId}
          selected={picks[product] ?? emptyPicks}
          names={names}
          onAdd={addPick}
          onRemove={removePick}
        />
      ))}
      <div>
        <Button variant='contained' onClick={onDone}>
          {translation.translate('Action.Done')}
        </Button>
      </div>
    </div>
  );
};

export default PrefillTargetChoice;
