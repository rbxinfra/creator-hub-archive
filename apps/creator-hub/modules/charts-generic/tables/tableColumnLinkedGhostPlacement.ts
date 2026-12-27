import type { LayoutBox, ReorderPosition } from './tableColumnReorderAnimation';

export type ReorderAxis = 'x' | 'y';

export type ReorderSlot = {
  readonly key: string;
  readonly box: LayoutBox;
};

// Lets a linked ghost drift about half a slot past either end, matching how far
// the dragged ghost can overshoot before it stops changing the order.
const MAX_SLOT_OVERSHOOT = 0.5;

const getCenter = (box: LayoutBox, axis: ReorderAxis) =>
  axis === 'x' ? box.left + box.width / 2 : box.top + box.height / 2;

const getSize = (box: LayoutBox, axis: ReorderAxis) => (axis === 'x' ? box.width : box.height);

/**
 * Converts a position along the axis into a continuous slot index, where
 * `1.5` sits halfway between the centers of slots 1 and 2.
 */
export const getFractionalSlotIndex = (
  centers: readonly number[],
  position: number,
  singleSlotSize: number,
): number | null => {
  const lastIndex = centers.length - 1;
  const first = centers[0];
  const last = centers[lastIndex];
  if (first === undefined || last === undefined) {
    return null;
  }
  if (lastIndex === 0) {
    return singleSlotSize > 0 ? (position - first) / singleSlotSize : 0;
  }
  if (position <= first) {
    const spacing = (centers[1] ?? first) - first;
    return spacing > 0 ? Math.max(-MAX_SLOT_OVERSHOOT, (position - first) / spacing) : 0;
  }
  if (position >= last) {
    const spacing = last - (centers[lastIndex - 1] ?? last);
    return spacing > 0
      ? Math.min(lastIndex + MAX_SLOT_OVERSHOOT, lastIndex + (position - last) / spacing)
      : lastIndex;
  }
  const upperIndex = centers.findIndex((center) => center > position);
  const lower = centers[upperIndex - 1] ?? first;
  const upper = centers[upperIndex] ?? last;
  return upperIndex - 1 + (upper > lower ? (position - lower) / (upper - lower) : 0);
};

/** Inverse of {@link getFractionalSlotIndex}: the axis position for a continuous slot index. */
export const getPositionAtSlotIndex = (
  centers: readonly number[],
  slotIndex: number,
  singleSlotSize: number,
): number | null => {
  const lastIndex = centers.length - 1;
  const first = centers[0];
  const last = centers[lastIndex];
  if (first === undefined || last === undefined) {
    return null;
  }
  if (lastIndex === 0) {
    return first + slotIndex * singleSlotSize;
  }
  if (slotIndex <= 0) {
    return first + slotIndex * ((centers[1] ?? first) - first);
  }
  if (slotIndex >= lastIndex) {
    return last + (slotIndex - lastIndex) * (last - (centers[lastIndex - 1] ?? last));
  }
  const lowerIndex = Math.floor(slotIndex);
  const lower = centers[lowerIndex] ?? first;
  const upper = centers[lowerIndex + 1] ?? last;
  return lower + (slotIndex - lowerIndex) * (upper - lower);
};

type LinkedGhostPositionArgs = {
  readonly columnKey: string;
  readonly ghostBox: LayoutBox;
  readonly originAxis: ReorderAxis;
  readonly originSlots: readonly ReorderSlot[];
  readonly linkedAxis: ReorderAxis;
  readonly linkedSlots: readonly ReorderSlot[];
};

/**
 * Places the linked surface's ghost at the same relative slot position as the
 * dragged ghost. Both surfaces render the same preview order, so slot `i`
 * holds the same column on each side once they are narrowed to shared keys.
 */
export const getLinkedGhostPosition = ({
  columnKey,
  ghostBox,
  originAxis,
  originSlots,
  linkedAxis,
  linkedSlots,
}: LinkedGhostPositionArgs): ReorderPosition | null => {
  const linkedKeys = new Set(linkedSlots.map((slot) => slot.key));
  const sharedOriginSlots = originSlots.filter((slot) => linkedKeys.has(slot.key));
  const originKeys = new Set(sharedOriginSlots.map((slot) => slot.key));
  const sharedLinkedSlots = linkedSlots.filter((slot) => originKeys.has(slot.key));
  const originPlaceholder = sharedOriginSlots.find((slot) => slot.key === columnKey);
  const linkedPlaceholder = sharedLinkedSlots.find((slot) => slot.key === columnKey);
  if (!originPlaceholder || !linkedPlaceholder) {
    return null;
  }
  const slotIndex = getFractionalSlotIndex(
    sharedOriginSlots.map((slot) => getCenter(slot.box, originAxis)),
    getCenter(ghostBox, originAxis),
    getSize(originPlaceholder.box, originAxis),
  );
  const center =
    slotIndex === null
      ? null
      : getPositionAtSlotIndex(
          sharedLinkedSlots.map((slot) => getCenter(slot.box, linkedAxis)),
          slotIndex,
          getSize(linkedPlaceholder.box, linkedAxis),
        );
  if (center === null) {
    return null;
  }
  const { box } = linkedPlaceholder;
  return linkedAxis === 'x'
    ? { x: center - box.width / 2, y: box.top }
    : { x: box.left, y: center - box.height / 2 };
};
