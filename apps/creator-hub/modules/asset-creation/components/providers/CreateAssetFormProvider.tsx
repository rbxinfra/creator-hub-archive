import type { FunctionComponent } from 'react';
import React, { useState, useMemo, useEffect } from 'react';
import Router from 'next/router';
import CreateAssetFormContext from './CreateAssetFormContext';

const uploadPagePathname = '/dashboard/creations/upload';

const CreateAssetFormProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const [droppedFile, setDroppedFile] = useState<File | undefined>();

  const updateDroppedFile = (f?: File) => {
    setDroppedFile(f);
  };

  useEffect(() => {
    const clearDroppedFileOffUploadPage = () => {
      if (Router.pathname !== uploadPagePathname) {
        setDroppedFile(undefined);
      }
    };

    Router.events.on('routeChangeComplete', clearDroppedFileOffUploadPage);
    return () => {
      Router.events.off('routeChangeComplete', clearDroppedFileOffUploadPage);
    };
  }, []);

  const value = useMemo(() => ({ droppedFile, updateDroppedFile }), [droppedFile]);

  return (
    <CreateAssetFormContext.Provider value={value}>{children}</CreateAssetFormContext.Provider>
  );
};

export default CreateAssetFormProvider;
