import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import { UnifiedSearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import type {
  TPendingTranslationFunction,
  TUseTranslationTranslateFunction,
  TUseTranslationTranslateWithNamespaceFunction,
} from '@modules/analytics-translations/types';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { SearchSource } from '../../rights/components/matches/SearchEnums';
import getUnifiedItemSubtypeDescriptor from './unifiedItemSubtypeTaxonomy';

const getUnifiedSearchItemSubtypeLabel = (
  result: UnifiedSearchContent,
  source: SearchSource.Avatar | SearchSource.Development,
  translate: TUseTranslationTranslateFunction,
  translateWithNamespace: TUseTranslationTranslateWithNamespaceFunction,
  tPendingTranslation: TPendingTranslationFunction,
): string => {
  const subtypeDescriptor = getUnifiedItemSubtypeDescriptor(result.itemSubtype);
  if (subtypeDescriptor) {
    return subtypeDescriptor.resolveTypeLabel({
      translateWithNamespace,
      tPendingTranslation,
    });
  }

  if (source === SearchSource.Avatar) {
    return translateWithNamespace(
      TranslationNamespace.Creations,
      result.contentType === UnifiedSearchContentContentTypeEnum.Bundle
        ? 'Label.Bundle'
        : 'Label.Asset',
    );
  }

  return translate('Label.Unknown');
};

export default getUnifiedSearchItemSubtypeLabel;
