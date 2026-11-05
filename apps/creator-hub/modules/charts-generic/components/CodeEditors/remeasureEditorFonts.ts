import type { Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';

// Dialog open animation is transform: scale() for 300ms. Poll a bit longer so a
// slow frame cannot measure character width while the dialog is still scaling.
const REMEASURE_POLL_MS = 50;
const REMEASURE_MAX_ATTEMPTS = 20;
const SCALE_EPSILON = 0.001;
const GENERIC_FONT_FAMILIES = new Set([
  'monospace',
  'sans-serif',
  'serif',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-monospace',
  'ui-sans-serif',
  'ui-serif',
]);

// Translations and an identity matrix do not change offsetWidth. Only a
// non-1 scale does, which is what the dialog open animation applies.
const transformScalesLayout = (transform: string): boolean => {
  const match = /^matrix(3d)?\(([^)]+)\)$/.exec(transform.trim());
  if (!match) {
    return transform !== 'none' && transform !== '';
  }
  const values = match[2].split(',').map((part) => Number(part.trim()));
  const scaleX = values[0];
  const scaleY = match[1] ? values[5] : values[3];
  if (
    scaleX === undefined ||
    scaleY === undefined ||
    Number.isNaN(scaleX) ||
    Number.isNaN(scaleY)
  ) {
    return true;
  }
  return Math.abs(scaleX - 1) > SCALE_EPSILON || Math.abs(scaleY - 1) > SCALE_EPSILON;
};

const primaryFontFamily = (fontFamily: string): string | undefined => {
  for (const family of fontFamily.split(',')) {
    const name = family.trim().replaceAll(/^['"]|['"]$/g, '');
    if (name && !GENERIC_FONT_FAMILIES.has(name.toLowerCase())) {
      return name;
    }
  }
  return undefined;
};

const ancestorIsScaling = (node: HTMLElement | null): boolean => {
  // The editor node is missing until Monaco finishes mounting. Keep waiting so
  // the first measurement is not taken against an unattached document.
  if (!node) {
    return true;
  }
  let current: HTMLElement | null = node;
  while (current) {
    if (transformScalesLayout(window.getComputedStyle(current).transform)) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
};

/**
 * Monaco caches character width on first layout. That width is wrong when Builder Mono
 * is still swapping in, or when an ancestor dialog is mid scale-animation: older Chrome
 * reports offsetWidth in transformed pixels and the caret then drifts off the glyphs.
 * Measure again once the rendered font is loaded and no ancestor is scaled.
 */
export const scheduleEditorFontRemeasure = (
  codeEditor: editor.IStandaloneCodeEditor,
  monaco: Monaco,
): void => {
  let disposed = false;
  const timers = new Set<number>();

  const remeasure = () => {
    if (!disposed) {
      monaco.editor.remeasureFonts();
    }
  };

  const schedule = (callback: () => void) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      callback();
    }, REMEASURE_POLL_MS);
    timers.add(timer);
  };

  const remeasureWhenStable = () => {
    if (disposed) {
      return;
    }
    let attempts = 0;
    const tick = () => {
      if (disposed) {
        return;
      }
      attempts += 1;
      if (!ancestorIsScaling(codeEditor.getDomNode()) || attempts >= REMEASURE_MAX_ATTEMPTS) {
        remeasure();
        return;
      }
      schedule(tick);
    };
    schedule(tick);
  };

  remeasureWhenStable();

  if (typeof document !== 'undefined' && document.fonts?.load) {
    const fontSize = codeEditor.getOption(monaco.editor.EditorOption.fontSize);
    const fontFamily = codeEditor.getOption(monaco.editor.EditorOption.fontFamily);
    const family = typeof fontFamily === 'string' ? primaryFontFamily(fontFamily) : undefined;
    if (family) {
      void document.fonts
        .load(`${fontSize}px "${family}"`)
        .then(remeasureWhenStable)
        .catch(remeasureWhenStable);
    }
  }

  codeEditor.onDidDispose(() => {
    disposed = true;
    timers.forEach((timer) => {
      window.clearTimeout(timer);
    });
    timers.clear();
  });
};
