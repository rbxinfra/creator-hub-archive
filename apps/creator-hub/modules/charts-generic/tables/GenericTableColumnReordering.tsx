import type { ReactNode } from 'react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  LinkedTableColumnDragGhost,
  TableColumnDragHandleDecoration,
  TableColumnDragOverlay,
} from './TableColumnDragGhost';
import type { TableColumnReordering } from './useTableColumnReordering';

const TABLE_HEADER_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 5 })],
  }),
  KeyboardSensor,
];

function ReorderableTableColumns({
  children,
  reordering,
}: {
  readonly children: ReactNode;
  readonly reordering: TableColumnReordering;
}) {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const reorderColumnLabel = tPendingTranslation(
    'Reorder metric column',
    'Accessible label for a table metric column drag handle.',
    translationKey('Action.ExploreMode.ReorderTableColumn', TranslationNamespace.Analytics),
  );
  const { ghost, ghostRef, linkedDrag, onBeforeDragStart, onDragOver, onDragEnd } = reordering;
  const handleDecoration = <TableColumnDragHandleDecoration label={reorderColumnLabel} />;

  return (
    <DragDropProvider
      sensors={TABLE_HEADER_SENSORS}
      onBeforeDragStart={onBeforeDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}>
      {children}
      <TableColumnDragOverlay
        ref={ghostRef}
        ghost={ghost}
        variant='column'
        decoration={handleDecoration}
      />
      {linkedDrag ? (
        <LinkedTableColumnDragGhost
          popoverRef={linkedDrag.popoverRef}
          ghost={linkedDrag.ghost}
          variant='column'
          decoration={handleDecoration}
        />
      ) : null}
    </DragDropProvider>
  );
}

export default function GenericTableColumnReordering({
  children,
  reordering,
}: {
  readonly children: ReactNode;
  readonly reordering: TableColumnReordering | undefined;
}) {
  return reordering ? (
    <ReorderableTableColumns reordering={reordering}>{children}</ReorderableTableColumns>
  ) : (
    children
  );
}
