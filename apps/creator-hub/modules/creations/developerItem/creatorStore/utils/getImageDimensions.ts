export type ImageDimensions = {
  width: number;
  height: number;
};

/** Returns pixel size when the browser can decode the file; otherwise null (e.g. TGA). */
const getImageDimensions = (file: File): Promise<ImageDimensions | null> => {
  if (typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(null);
  }

  const objectUrl = URL.createObjectURL(file);

  return new Promise((resolve) => {
    const image = new Image();

    const finish = (dimensions: ImageDimensions | null) => {
      URL.revokeObjectURL(objectUrl);
      resolve(dimensions);
    };

    image.addEventListener(
      'load',
      () => {
        if (image.naturalWidth === 0 || image.naturalHeight === 0) {
          finish(null);
          return;
        }

        finish({ width: image.naturalWidth, height: image.naturalHeight });
      },
      { once: true },
    );
    image.addEventListener(
      'error',
      () => {
        finish(null);
      },
      { once: true },
    );
    image.src = objectUrl;
  });
};

export default getImageDimensions;
