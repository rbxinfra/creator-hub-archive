import type { Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { useTranslation } from '@rbx/intl';
import { FormControlLabel, FormHelperText, Grid, Link, Switch, Typography } from '@rbx/ui';
import type { ExperienceAccessFormType } from '../ExperienceAccessTypes';

type Props = {
  control: Control<ExperienceAccessFormType>;
  // Unique DOM id for the toggle so fiat and Robux instances do not collide.
  id: string;
  learnMoreUrl: string;
  disabled?: boolean;
  isDemoModeCooldownActive?: boolean;
};

function ExperienceAccessDemoMode({
  control,
  id,
  learnMoreUrl,
  disabled = false,
  isDemoModeCooldownActive = false,
}: Props) {
  const { translate, translateHTML } = useTranslation();

  return (
    <Grid item XSmall={12}>
      <Controller
        name='demoModeEnabled'
        control={control}
        shouldUnregister={false}
        render={({ field: demoField }) => (
          <FormControlLabel
            control={
              <Switch
                id={id}
                aria-label={translate('Label.EnableDemoMode')}
                onChange={(e) => demoField.onChange(e.target.checked)}
                checked={demoField.value ?? false}
                disabled={disabled}
              />
            }
            label={
              <Grid container direction='column'>
                <Typography variant='body1'>{translate('Label.EnableDemoMode')}</Typography>
                <FormHelperText>
                  {isDemoModeCooldownActive
                    ? translate('Message.DemoModeCooldown')
                    : translateHTML('Description.EnableDemoMode', [
                        {
                          opening: 'linkStart',
                          closing: 'linkEnd',
                          content(chunks) {
                            return (
                              <Link
                                href={`${learnMoreUrl}#demo-mode`}
                                target='_blank'
                                underline='always'>
                                {chunks}
                              </Link>
                            );
                          },
                        },
                      ])}
                </FormHelperText>
              </Grid>
            }
          />
        )}
      />
    </Grid>
  );
}

export default ExperienceAccessDemoMode;
