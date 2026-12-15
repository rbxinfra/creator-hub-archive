import React, { type FunctionComponent, useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import { Checkbox, FormControlLabel, Grid, Typography } from '@rbx/ui';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { deactivateDisclaimerContent } from '../../constants/deactivateDisclaimerConstants';

export type DeactivateGroupDisclaimerContentProps = {
  isAcknowledged: boolean;
  onAcknowledgedChange: (acknowledged: boolean) => void;
  usePendingFundsDisclosure?: boolean;
};

const DeactivateGroupDisclaimerContent: FunctionComponent<
  DeactivateGroupDisclaimerContentProps
> = ({ isAcknowledged, onAcknowledgedChange, usePendingFundsDisclosure = false }) => {
  const { translate, translateWithNamespace } = useTranslation();
  const handleAcknowledgedChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onAcknowledgedChange(event.target.checked);
    },
    [onAcknowledgedChange],
  );
  const [inaccessible, experiences, items, irreversible, funds] = deactivateDisclaimerContent;
  const translatedDisclaimerContent = [
    {
      ...inaccessible,
      title: translate('Heading.DeactivateGroupInaccessible'),
      description: translate('Description.DeactivateGroupInaccessible'),
    },
    {
      ...experiences,
      title: translate('Heading.DeactivateGroupExperiencesNeutralized'),
      description: translate('Description.DeactivateGroupExperiencesNeutralized'),
    },
    {
      ...items,
      title: translate('Heading.DeactivateGroupItemsDelisted'),
      description: translate('Description.DeactivateGroupItemsDelisted'),
    },
    {
      ...irreversible,
      title: translate('Heading.DeactivateGroupIrreversible'),
      description: translate('Description.DeactivateGroupIrreversible'),
    },
    {
      ...funds,
      title: translate('Heading.DeactivateGroupFundsDisclosure'),
      description: usePendingFundsDisclosure
        ? translateWithNamespace(
            TranslationNamespace.Groups,
            'Description.DeactivateGroupPendingFundsDisclosure',
          )
        : translate('Description.DeactivateGroupFundsDisclosure'),
    },
  ];

  return (
    <div className='flex flex-col gap-xxlarge'>
      {translatedDisclaimerContent.map(({ IconComponent, id, title, description }) => (
        <Grid key={id} container>
          <Grid item className='margin-right-small padding-top-xxsmall'>
            <IconComponent />
          </Grid>
          <Grid item XSmall>
            <Grid container>
              <Grid item XSmall={12}>
                <Typography variant='h6' className='margin-bottom-small'>
                  {title}
                </Typography>
              </Grid>
              <Typography variant='captionBody' color='secondary'>
                {description}
              </Typography>
            </Grid>
          </Grid>
        </Grid>
      ))}

      <FormControlLabel
        control={
          <Checkbox
            data-testid='deactivate-disclaimer-acknowledgement-checkbox'
            color='secondary'
            checked={isAcknowledged}
            onChange={handleAcknowledgedChange}
          />
        }
        label={
          <Typography variant='body2'>
            {translate('Description.DeactivateGroupAcknowledgement')}
          </Typography>
        }
      />
    </div>
  );
};

export default DeactivateGroupDisclaimerContent;
