import { useCallback, useState } from 'react';
import { useDialog } from '@rbx/ui';

const useItemCardMenuOpenState = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { ref: confirmationDialogRef } = useDialog();

  const onMenuOpenChange = useCallback(
    (open: boolean) => {
      if (!open && confirmationDialogRef.current) {
        return;
      }
      setIsMenuOpen(open);
    },
    [confirmationDialogRef],
  );

  return { isMenuOpen, setIsMenuOpen, onMenuOpenChange };
};

export default useItemCardMenuOpenState;
