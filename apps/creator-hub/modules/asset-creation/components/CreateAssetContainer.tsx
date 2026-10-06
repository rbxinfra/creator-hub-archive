import type { FunctionComponent } from 'react';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { withTranslation } from '@rbx/intl';
import useTextDocumentGate from '@modules/creations/home/hooks/useTextDocumentGate';
import { Asset } from '@modules/miscellaneous/common';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isCreateAssetAvailable } from '../constants/AssetTypeConstants';
import CreateAssetForm from './CreateAssetForm';

const CreateAssetContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const router = useRouter();
  const assetType = Object.values(Asset).find((value) => value === router.query.assetType);
  const isTextDocumentEnabled = useTextDocumentGate();

  useEffect(() => {
    // Codeowner is responsible for fixing errors.
    if (assetType === undefined) {
      void router.push(`/dashboard/creations`);
    }
  });

  if (assetType !== undefined && isCreateAssetAvailable(assetType, isTextDocumentEnabled)) {
    return <CreateAssetForm assetType={assetType} />;
  }
  return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
};

export default withTranslation(CreateAssetContainer, [
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.GenreType,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.AssetUpload,
  TranslationNamespace.Error,
  TranslationNamespace.Creations,
]);
