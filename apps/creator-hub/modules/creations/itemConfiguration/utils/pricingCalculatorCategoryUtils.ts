import { RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum } from '@rbx/client-itemconfiguration/v1';
import type { CategoryNode } from '@modules/clients/itemconfiguration';
import { Asset } from '@modules/miscellaneous/common';
import { mapAssetTypeIdToAsset } from '../../avatarItem/utils/loadAvatarItemsUtils';
import { translateBundleInfoTypeToBundleType } from '../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';

export type PricingCalculatorCategory = {
  id: string;
  name: string;
};

export type CategoryToItemTypeMap = Map<string, string>;

const BUNDLE_TYPE_ID_TO_ITEM_TYPE = Object.values(
  RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum,
).reduce<Record<number, string>>((acc, bundleType) => {
  const bundleTypeId = translateBundleInfoTypeToBundleType(bundleType);
  if (bundleTypeId !== undefined) {
    acc[bundleTypeId] = bundleType;
  }
  return acc;
}, {});

function assetTypeIdToItemTypeString(assetTypeId: number): string | undefined {
  return mapAssetTypeIdToAsset(assetTypeId);
}

export function bundleTypeIdToItemTypeString(bundleTypeId: number): string | undefined {
  return BUNDLE_TYPE_ID_TO_ITEM_TYPE[bundleTypeId];
}

export function getItemTypeFromCategoryNode(node: CategoryNode): string | undefined {
  const assetTypeIds = node.assetTypeIds ?? [];
  const bundleTypeIds = node.bundleTypeIds ?? [];

  if (assetTypeIds.length === 1 && bundleTypeIds.length === 0) {
    return assetTypeIdToItemTypeString(assetTypeIds[0]);
  }

  if (bundleTypeIds.length === 1 && assetTypeIds.length === 0) {
    return bundleTypeIdToItemTypeString(bundleTypeIds[0]);
  }

  return undefined;
}

function flattenPublishableCategories(nodes: CategoryNode[]): PricingCalculatorCategory[] {
  const result: PricingCalculatorCategory[] = [];

  nodes.forEach((node) => {
    if (node.id && node.name && node.isPublishable === true) {
      result.push({ id: node.id, name: node.name });
    }
    if (node.children?.length) {
      result.push(...flattenPublishableCategories(node.children));
    }
  });

  return result;
}

export function buildCategoryToItemTypeMap(nodes: CategoryNode[]): CategoryToItemTypeMap {
  const categoryToItemType: CategoryToItemTypeMap = new Map();

  const walkNodes = (categoryNodes: CategoryNode[]) => {
    categoryNodes.forEach((node) => {
      if (node.id && node.isPublishable === true) {
        const itemType = getItemTypeFromCategoryNode(node);
        if (itemType) {
          categoryToItemType.set(node.id, itemType);
        }
      }
      if (node.children?.length) {
        walkNodes(node.children);
      }
    });
  };

  walkNodes(nodes);
  return categoryToItemType;
}

export function buildPricingCalculatorCategories(
  nodes: CategoryNode[],
  allowedItemTypes?: Set<string>,
): PricingCalculatorCategory[] {
  const allCategories = flattenPublishableCategories(nodes);

  if (allowedItemTypes === undefined) {
    return allCategories;
  }

  const categoryToItemType = buildCategoryToItemTypeMap(nodes);

  return allCategories.filter((category) => {
    const itemType = categoryToItemType.get(category.id);
    return itemType !== undefined && allowedItemTypes.has(itemType);
  });
}

export function isAssetItemType(value: string): value is Asset {
  return Object.values(Asset).some((assetValue) => {
    const assetAsString: string = assetValue;
    return assetAsString === value;
  });
}

export function isBundleInfoBundleType(
  value: string,
): value is RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum {
  return Object.values(RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum).some(
    (bundleValue) => {
      const bundleAsString: string = bundleValue;
      return bundleAsString === value;
    },
  );
}

export function parseAllowedItemTypes(
  allowedAssetTypes: string[] | undefined,
  allowedBundleTypes: string[] | undefined,
): string[] {
  const itemTypes: string[] = [];

  allowedAssetTypes?.forEach((assetType) => {
    let parsedAssetType = assetType;

    if (parsedAssetType === 'TshirtAccessory') {
      parsedAssetType = 'TShirtAccessory';
    }

    if (isAssetItemType(parsedAssetType)) {
      itemTypes.push(parsedAssetType);
    }
  });

  allowedBundleTypes?.forEach((bundleType) => {
    if (isBundleInfoBundleType(bundleType)) {
      itemTypes.push(bundleType);
    }
  });

  return itemTypes;
}
