import React, { useCallback, useContext, useMemo, useState, useTransition } from 'react';

type UpdateActiveAnnotationId = (id: string | null) => void;

type ActivatedAnnotationContextType = {
  activeAnnotationId: string | null;
  /**
   * True while something layered over the chart owns the pointer — a timeline
   * scrubber being hovered or dragged, for instance. Annotations dim and stop
   * responding to the pointer for as long as it lasts.
   */
  interactionDisabled: boolean;
  updateActiveAnnotationId?: UpdateActiveAnnotationId;
};

const ActivatedAnnotationContext = React.createContext<ActivatedAnnotationContextType>({
  activeAnnotationId: null,
  interactionDisabled: false,
  updateActiveAnnotationId: undefined,
});

const UpdateActiveAnnotationIdContext = React.createContext<UpdateActiveAnnotationId | undefined>(
  undefined,
);

export const useActivatedAnnotation = () => {
  return useContext(ActivatedAnnotationContext);
};

/**
 * Only the setter, which keeps one identity, so the chart reading it does not re-render every
 * time the active annotation changes.
 */
export const useUpdateActiveAnnotationId = (): UpdateActiveAnnotationId | undefined =>
  useContext(UpdateActiveAnnotationIdContext);

export const ActivatedAnnotationProvider: React.FC<
  React.PropsWithChildren<{ interactionDisabled?: boolean }>
> = ({ children, interactionDisabled = false }) => {
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(null);
  // Use transition to handle rapid hover events on annotations smoothly,
  // preventing UI blocking when many annotations are present
  const [, startTransition] = useTransition();
  const updateActiveAnnotationId = useCallback(
    (newActiveAnnotationId: string | null) => {
      startTransition(() => {
        setActiveAnnotationId(newActiveAnnotationId);
      });
    },
    [startTransition],
  );

  const value = useMemo(
    () => ({
      // Nothing counts as active while interaction is off, so the parts that
      // only appear on hover — curtains, plot lines, expanded groups — stay put
      // even if Highcharts' own plot band events keep firing underneath.
      activeAnnotationId: interactionDisabled ? null : activeAnnotationId,
      interactionDisabled,
      updateActiveAnnotationId,
    }),
    [activeAnnotationId, interactionDisabled, updateActiveAnnotationId],
  );

  return (
    <UpdateActiveAnnotationIdContext.Provider value={updateActiveAnnotationId}>
      <ActivatedAnnotationContext.Provider value={value}>
        {children}
      </ActivatedAnnotationContext.Provider>
    </UpdateActiveAnnotationIdContext.Provider>
  );
};
