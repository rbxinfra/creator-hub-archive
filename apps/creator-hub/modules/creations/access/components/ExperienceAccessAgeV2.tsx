import type { UseFormReturn } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Link, Radio, RadioGroup } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  ageRestrictionTypeTranslationKeys,
  unselectedRadioStrokeClassName,
} from '../constants/AccessConstants';
import type { ExperienceAccessFormType } from '../ExperienceAccessTypes';
import { AgeRestrictionType } from '../ExperienceAccessTypes';
import ExperienceAccessSection from './ExperienceAccessSection';

type Props = {
  methods: UseFormReturn<ExperienceAccessFormType>;
};

function ExperienceAccessAgeV2({ methods }: Props) {
  const { translate, translateHTML } = useTranslation();
  const { control } = methods;

  return (
    <ExperienceAccessSection
      title={translate('Heading.Age')}
      description={translateHTML('Description.Age', [
        {
          opening: 'startLink',
          closing: 'endLink',
          content(chunks) {
            return (
              <Link
                href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/publishing/publish-experiences-and-places#configure-experiences`}
                target='_blank'
                variant='Inline'
                underline='always'
                isExternal={false}>
                {chunks}
              </Link>
            );
          },
        },
      ])}>
      <Controller
        name='minimumAge'
        control={control}
        render={({ field }) => (
          <RadioGroup
            value={field.value}
            onValueChange={field.onChange}
            size='Medium'
            placement='Start'>
            {Object.values(AgeRestrictionType).map((ageType) => {
              const label = translate(ageRestrictionTypeTranslationKeys[ageType], {
                age: ageType,
              });
              return (
                <Radio
                  key={ageType}
                  className={unselectedRadioStrokeClassName}
                  value={ageType}
                  label={label}
                />
              );
            })}
          </RadioGroup>
        )}
      />
    </ExperienceAccessSection>
  );
}

export default ExperienceAccessAgeV2;
