import React, { type FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import type { TGameDetailsField } from '../game-details/isGameDetailsComplete';

const PublishingNamespace = 'CreatorDashboard.Publishing';

// The subtitle for the metadata CTA page changes depending on which fields are missing.  This defines the priority
// and translation keys.
const MetadataSuggestions: { fields: readonly TGameDetailsField[]; key: string }[] = [
  { fields: ['icon', 'thumbnail'], key: 'Description.MetadataImages' },
  { fields: ['thumbnail'], key: 'Description.MetadataAThumbnail' },
  { fields: ['icon'], key: 'Description.MetadataAnIcon' },
  { fields: ['genre'], key: 'Description.MetadataAGenre' },
  { fields: ['description'], key: 'Description.MetadataADescription' },
];

const AddMetadataSubtitle: FunctionComponent<{
  missingFields: readonly TGameDetailsField[];
}> = ({ missingFields }) => {
  const { translateWithNamespace } = useTranslation();
  const remaining = new Set(missingFields);
  const metadata = MetadataSuggestions.filter(({ fields }) => {
    if (!fields.every((field) => remaining.has(field))) {
      return false;
    }
    fields.forEach((field) => remaining.delete(field));
    return true;
  });
  const [first, second, third] = metadata;
  if (!first) {
    return null;
  }

  const metadataA = translateWithNamespace(PublishingNamespace, first.key);
  return (
    <span className='text-body-medium content-default'>
      {third && second
        ? translateWithNamespace(PublishingNamespace, 'Description.AddMetadataThreeItems', {
            metadataA,
            metadataB: translateWithNamespace(PublishingNamespace, second.key),
            metadataC: translateWithNamespace(PublishingNamespace, third.key),
          })
        : second
          ? translateWithNamespace(PublishingNamespace, 'Description.AddMetadata', {
              metadataA,
              metadataB: translateWithNamespace(PublishingNamespace, second.key),
            })
          : translateWithNamespace(PublishingNamespace, 'Description.AddMetadataSingleItem', {
              metadata: metadataA,
            })}
    </span>
  );
};

export default AddMetadataSubtitle;
