import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  QuestionnaireCard,
  QuestionnaireCardList,
} from '../../components/shared/QuestionnaireCard';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import useIsBelowMediumViewport from '../../hooks/useIsBelowMediumViewport';

export interface AvailabilityByLocationTableRow {
  countryCode?: string;
  countryName: string;
  descriptors: string;
  ageRange: string;
}

interface AvailabilityByLocationTableProps {
  countries: AvailabilityByLocationTableRow[];
}

const AvailabilityByLocationTable: FunctionComponent<AvailabilityByLocationTableProps> = ({
  countries,
}) => {
  const { translate } = useTranslation();
  const isMobile = useIsBelowMediumViewport();

  if (isMobile) {
    return (
      <QuestionnaireCardList>
        {countries.map((country, index) => (
          <QuestionnaireCard
            key={country.countryCode ?? index}
            title={country.countryName || '—'}
            sections={[
              { label: translate('TableHead.Descriptors'), content: country.descriptors || '—' },
              {
                label: translate('Title.GuidelinesAgeRestriction'),
                content: country.ageRange || '—',
              },
            ]}
          />
        ))}
      </QuestionnaireCardList>
    );
  }

  return (
    <QuestionnaireTable>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>{translate('Title.Location')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('TableHead.Descriptors')}
          </QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('Title.GuidelinesAgeRestriction')}
          </QuestionnaireTableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {countries.map((country, index) => (
          <TableRow key={country.countryCode ?? index}>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{country.countryName || '—'}</span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{country.descriptors || '—'}</span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{country.ageRange || '—'}</span>
            </QuestionnaireTableCell>
          </TableRow>
        ))}
      </TableBody>
    </QuestionnaireTable>
  );
};

export default AvailabilityByLocationTable;
