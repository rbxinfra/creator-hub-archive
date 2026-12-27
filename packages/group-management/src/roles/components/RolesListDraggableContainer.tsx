import type { FC, ReactElement } from 'react';
import React from 'react';
import type {
  DroppableProvided,
  OnDragEndResponder,
  OnDragStartResponder,
} from '@hello-pangea/dnd';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';

type TRolesListDraggableContainerProps = {
  children: (ReactElement | null)[];
  onDragEnd: OnDragEndResponder;
  onDragStart?: OnDragStartResponder;
  droppableId: string;
};

const RolesListDraggableContainer: FC<TRolesListDraggableContainerProps> = ({
  onDragEnd,
  onDragStart,
  droppableId,
  children,
}) => {
  return (
    <DragDropContext onDragEnd={onDragEnd} onDragStart={onDragStart}>
      <Droppable droppableId={droppableId}>
        {(provided: DroppableProvided) => (
          <div
            style={{ maxWidth: '100%', width: '100%' }}
            ref={provided.innerRef}
            {...provided.droppableProps}>
            {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- children is typed as role-row elements; the rule doesn't follow element arrays */}
            {children}
            {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- @hello-pangea/dnd types placeholder as ReactNode; it renders the drag placeholder element or null */}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
};

export default RolesListDraggableContainer;
