import type { FunctionComponent } from 'react';
import { Badge } from '@rbx/foundation-ui';

export type DevelopmentItemAssetTypeBadgeProps = {
  label: string;
};

/** Foundation's Badge has no text style option, so the label is overridden to regular body text. */
const DevelopmentItemAssetTypeBadge: FunctionComponent<DevelopmentItemAssetTypeBadgeProps> = ({
  label,
}) => <Badge className='[&_span]:text-body-small' label={label} size='Small' variant='Neutral' />;

export default DevelopmentItemAssetTypeBadge;
