import type { FC } from 'react';
import { useMemo } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { VersionFilterOptionLimit } from '../constants/computeFunctionConstants';

type ComputeFunctionVersionFilterProps = {
  /** Latest version of the function; the options count down from it. */
  latestVersion?: number;
  /** Selected version, or undefined for all versions. */
  value?: number;
  onChange: (version: number | undefined) => void;
};

const AllVersionsValue = 'all';

/** The most recent versions, newest first, plus the selected one if it's older. */
const getVersionOptions = (latestVersion: number | undefined, selected: number | undefined) => {
  const versions: number[] = [];
  const oldest = Math.max(1, (latestVersion ?? 0) - VersionFilterOptionLimit + 1);
  for (let version = latestVersion ?? 0; version >= oldest; version -= 1) {
    versions.push(version);
  }
  if (selected != null && !versions.includes(selected)) {
    versions.push(selected);
  }
  return versions;
};

const ComputeFunctionVersionFilter: FC<ComputeFunctionVersionFilterProps> = ({
  latestVersion,
  value,
  onChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const versions = useMemo(() => getVersionOptions(latestVersion, value), [latestVersion, value]);
  const allVersionsLabel = tPendingTranslation(
    'All versions',
    'Version filter option that shows invocations of every compute function version',
    translationKey('Label.AllVersions', TranslationNamespace.ComputeFunctions),
  );

  const handleValueChange = (nextValue: string) => {
    const version = Number(nextValue);
    onChange(nextValue === AllVersionsValue || !Number.isInteger(version) ? undefined : version);
  };

  return (
    <Dropdown
      size='Medium'
      className='min-width-[220px]'
      label={tPendingTranslation(
        'Version',
        'Label for the filter that limits invocations to one compute function version',
        translationKey('Label.VersionFilter', TranslationNamespace.ComputeFunctions),
      )}
      placeholder={allVersionsLabel}
      value={value == null ? AllVersionsValue : String(value)}
      onValueChange={handleValueChange}>
      <Menu>
        <MenuItem value={AllVersionsValue} title={allVersionsLabel} />
        {versions.map((version) => (
          <MenuItem
            key={version}
            value={String(version)}
            title={tPendingTranslation(
              'Version {version}',
              'Version filter option for one compute function version; {version} is the number',
              translationKey('Label.VersionOption', TranslationNamespace.ComputeFunctions),
              { version: String(version) },
            )}
          />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default ComputeFunctionVersionFilter;
