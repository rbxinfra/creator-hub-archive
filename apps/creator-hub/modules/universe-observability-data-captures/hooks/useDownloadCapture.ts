import { useMutation } from '@tanstack/react-query';
import { useDataCaptureClient } from '../components/DataCaptureClientProvider';
import { CaptureFileVariant, type CaptureObject } from '../types/dataCapture';
import { captureFileName, saveBlobAsFile } from '../utils/downloadCaptureFile';

/**
 * Downloads a capture's full file through the client in {@link DataCaptureClientProvider} and
 * saves it in the browser.
 */
const useDownloadCapture = (universeId: number) => {
  const client = useDataCaptureClient();
  return useMutation({
    mutationFn: async (capture: Pick<CaptureObject, 'captureId' | 'dataSource'>) => {
      const file = await client.downloadCapture(
        universeId,
        capture.captureId,
        CaptureFileVariant.Full,
      );
      saveBlobAsFile(file, captureFileName(capture));
    },
  });
};

export default useDownloadCapture;
