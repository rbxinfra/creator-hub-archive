import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useDragDropManager } from '@dnd-kit/react';
import { CardGridController } from '../utils/cardGridController';
import { CardGridEngine } from '../utils/cardGridEngine';
import type { CardGridLayout } from '../utils/cardGridLayout';

type UseCardGridOptions = {
  readonly layout: CardGridLayout;
  readonly onLayoutChange: (layout: CardGridLayout) => void;
  readonly isRowViewport: boolean;
};

/**
 * Hosts a card grid inside the ambient `DragDropProvider`: owns the grid's store, keeps it in step
 * with the layout the page holds, and attaches the engine that turns drags into sessions.
 */
const useCardGrid = ({ isRowViewport, layout, onLayoutChange }: UseCardGridOptions) => {
  const manager = useDragDropManager();
  const [controller] = useState(() => new CardGridController(layout));

  useLayoutEffect(() => {
    controller.setConfig({ onLayoutChange, isRowViewport });
  }, [controller, isRowViewport, onLayoutChange]);

  // A layout effect, so cards the new layout moves are redrawn before the browser paints the
  // committed layout under them.
  useLayoutEffect(() => {
    controller.commit(layout);
  }, [controller, layout]);

  useEffect(() => {
    if (!manager) {
      return undefined;
    }
    const engine = new CardGridEngine(manager, controller);
    return () => engine.destroy();
  }, [controller, manager]);

  const gridRef = useCallback(
    (element: HTMLElement | null) => {
      controller.setGridElement(element);
    },
    [controller],
  );

  return { controller, gridRef };
};

export default useCardGrid;
