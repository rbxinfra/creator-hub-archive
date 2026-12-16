import { useEffect, useState } from 'react';
import EDGE_FADE_MASK_DATA_URL from '../edgeFadeMask';
import { BACKGROUND_IMAGE_HEIGHT, BACKGROUND_IMAGE_WIDTH } from '../geometry/cycloramaGeometry';
import type { PreparedBackground } from '../utils/canvas';
import { loadImage, prepareBackground } from '../utils/canvas';

export type BackgroundSource =
  | { status: 'empty' }
  | { status: 'loading' }
  | { status: 'invalidSize' }
  | { status: 'error' }
  | { status: 'ready'; background: PreparedBackground };

type SettledSource = Exclude<BackgroundSource, { status: 'empty' } | { status: 'loading' }>;

let maskPromise: Promise<HTMLImageElement> | null = null;

const loadMask = () => {
  maskPromise ??= loadImage(EDGE_FADE_MASK_DATA_URL).catch((error: unknown) => {
    maskPromise = null;
    throw error;
  });
  return maskPromise;
};

const prepareSource = async (imageUrl: string): Promise<SettledSource> => {
  const [image, mask] = await Promise.all([loadImage(imageUrl), loadMask()]);
  if (
    image.naturalWidth !== BACKGROUND_IMAGE_WIDTH ||
    image.naturalHeight !== BACKGROUND_IMAGE_HEIGHT
  ) {
    return { status: 'invalidSize' };
  }
  return { status: 'ready', background: prepareBackground(image, mask) };
};

/**
 * Decodes the selected image and prepares it the way the upload pipeline will store it. Only
 * 2560x1440 images can be previewed; the backend rejects any other size.
 */
const useBackgroundSource = (imageUrl: string | null): BackgroundSource => {
  const [settled, setSettled] = useState<{ url: string; source: SettledSource } | null>(null);

  useEffect(() => {
    if (!imageUrl) {
      return undefined;
    }
    let isCancelled = false;
    void prepareSource(imageUrl)
      .catch((): SettledSource => ({ status: 'error' }))
      .then((source) => {
        if (!isCancelled) {
          setSettled({ url: imageUrl, source });
        }
      });
    return () => {
      isCancelled = true;
      setSettled(null);
    };
  }, [imageUrl]);

  if (!imageUrl) {
    return { status: 'empty' };
  }
  return settled?.url === imageUrl ? settled.source : { status: 'loading' };
};

export default useBackgroundSource;
