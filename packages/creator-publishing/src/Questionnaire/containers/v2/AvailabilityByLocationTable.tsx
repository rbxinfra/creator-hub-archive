import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';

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
