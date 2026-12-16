import { useEffect, useState } from 'react';
import { getDisplayImageUrl } from '../utils/tga';

/**
 * Object URL the browser can display for `file` (TGA is converted to PNG), revoked when the file
 * changes or the component unmounts.
 */
const useDisplayImageUrl = (file: File | null | undefined): string | null => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external resource that must be created and revoked alongside the file
    setUrl(null);
    if (!file) {
      return undefined;
    }
    let isCancelled = false;
    let objectUrl: string | null = null;
    void getDisplayImageUrl(file).then((displayUrl) => {
      if (isCancelled) {
        URL.revokeObjectURL(displayUrl);
        return;
      }
      objectUrl = displayUrl;
      setUrl(displayUrl);
    });
    return () => {
      isCancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [file]);

  return url;
};

export default useDisplayImageUrl;
