import { useEffect } from 'react';
import type { KeyHandler } from '../types';
import type { KeyShortcut } from '../utils/keyboardShortcutHandler';
import getOnKeyDownShortcutHandler, { isKeyShortcut } from '../utils/keyboardShortcutHandler';

const useKeyboardNavigation = (
  keyShortcutOrOnKeyDownFn: KeyHandler | KeyShortcut,
  shortcutCallback?: () => void,
) => {
  useEffect(() => {
    let onKeyDown: KeyHandler;
    if (isKeyShortcut(keyShortcutOrOnKeyDownFn)) {
      if (!shortcutCallback) {
        throw new Error('shortcutCallback is required when shortcutName is provided');
      }
      onKeyDown = getOnKeyDownShortcutHandler(keyShortcutOrOnKeyDownFn, shortcutCallback);
    } else {
      onKeyDown = keyShortcutOrOnKeyDownFn;
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
      }
    };
  }, [keyShortcutOrOnKeyDownFn, shortcutCallback]);
};

export default useKeyboardNavigation;
