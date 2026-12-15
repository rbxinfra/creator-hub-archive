import type { FunctionComponent } from 'react';
import React, { useState } from 'react';
import { Button, Typography } from '@rbx/ui';

export interface ExpandableTextProps {
  children?: string;
  lengthBeforeTrim?: number;
}
const ExpandableText: FunctionComponent<React.PropsWithChildren<ExpandableTextProps>> = ({
  children,
  lengthBeforeTrim = 70,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const displayText = children?.trim() || '';
  if (displayText.length > lengthBeforeTrim) {
    const shortText = `${displayText.slice(0, lengthBeforeTrim)}...`;
    const finalText = isExpanded ? displayText : shortText;
    const moreOrLess = isExpanded ? 'less' : 'more';
    return (
      <Typography variant='body2' sx={{ wordWrap: 'break-word' }}>
        {finalText}
        <Button
          sx={{ textTransform: 'none' }}
          size='small'
          onClick={() => setIsExpanded(!isExpanded)}>
          {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- existing copy; deferred to the systematic translation migration */}
          read {moreOrLess}
        </Button>
      </Typography>
    );
  }

  return <Typography variant='body2'>{displayText || '-'}</Typography>;
};

export default ExpandableText;
