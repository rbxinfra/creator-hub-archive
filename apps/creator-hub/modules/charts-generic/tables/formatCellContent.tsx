import type { ReactNode } from 'react';
import { dateTimeFormatter } from '@rbx/core';
import {
  Button,
  Checkbox,
  Icon,
  IconButton,
  Link,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import type { Locale } from '@rbx/intl';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Flex } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ComparisonChip from '../charts/ComparisonChip';
import { formatMediumDate, formatMediumDateTime } from '../charts/formatters/timeFormatters';
import { formatNumberWithSpec, NumberIcon } from '../charts/numberFormatters';
import CodeEditor from '../components/CodeEditors/CodeEditor';
import CodeEditorSupportedLanguages from '../components/CodeEditors/CodeEditorSupportedLanguages';
import DiffCodeEditor from '../components/CodeEditors/DiffCodeEditor';
import HighlightingCodeBlock, {
  HighlightingCodeBlockLanguage,
} from '../components/HighlightingCodeBlock/HighlightingCodeBlock';
import logAnalyticsError from '../utils/logAnalyticsError';
import ActionColumnCell from './cells/ActionColumnCell';
import cellAlignmentToJustifyContent from './cells/cellAlignmentToJustifyContent';
import CodeColumnCell from './cells/CodeColumnCell';
import HighlightedTagText, { containsHighlightTags } from './cells/HighlightedTagText';
import CopyRawJSONButton from './CopyRawJSONButton';
import GenericCellContentWithTooltip from './GenericCellContentWithTooltip';
import InlinePriceWithRobuxIcon from './InlinePriceWithRobuxIcon';
import StatusChip from './StatusChip';
import type { TableColumnConfig } from './types/GenericColumnType';
import { ColumnType, ColumnTypeToAlign, resolveTableColumnTitle } from './types/GenericColumnType';
import type { CellDataType } from './types/GenericTableType';

const formatCellContent = <
  TColumnKey extends string | number,
  TActionType extends string,
  TActionOn = string,
>(
  cellValue: CellDataType<TActionType, TActionOn> | undefined,
  config: TableColumnConfig<TColumnKey>,
  locale: Locale,
  translate: TranslationKeyToFormattedText,
  forCellInSummaryRow?: boolean,
  isRowSelected?: boolean,
): ReactNode => {
  if (!cellValue) {
    // NOTE(gperkins@20241105): this probably means some row data map was constructed incorrectly
    logAnalyticsError(
      `Table column ${config.columnKey} was attempting to format without a cellValue`,
    );
    return null;
  }

  const { type } = cellValue;
  if (config.columnType !== type) {
    // NOTE(gperkins@20241105): table cell type mismatch with column type
    throw new Error(
      `Table cell & column type mismatch: ${config.columnKey} has cell type ${type}, column type ${config.columnType}`,
    );
  }

  const cellContentAlignment = config.columnAlignment ?? ColumnTypeToAlign[config.columnType];
  switch (type) {
    case ColumnType.BoldText:
      return (
        <span
          className='text-label-medium ![font-weight:var(--font-weight-700)]'
          data-testid='boldtext-cell'>
          {cellValue.value}
        </span>
      );
    case ColumnType.Text: {
      const displayValue = cellValue.highlightedValue ?? cellValue.value;
      const textNode = containsHighlightTags(displayValue) ? (
        <HighlightedTagText text={displayValue} />
      ) : (
        displayValue
      );
      if (cellValue.subText || cellValue.hoverSubText) {
        return (
          <div>
            <div>{textNode}</div>
            {cellValue.subText && (
              <div className='text-body-small content-muted'>{cellValue.subText}</div>
            )}
            {cellValue.hoverSubText && (
              <div data-row-hover-reveal className='text-body-small content-muted'>
                {cellValue.hoverSubText}
              </div>
            )}
          </div>
        );
      }
      return textNode;
    }
    case ColumnType.Number: {
      const { value, comparisonChipSpec } = cellValue;
      if (Number.isNaN(value)) {
        return translate(translationKey('Label.NoData', TranslationNamespace.Analytics));
      }

      let formattedNode: ReactNode = value;

      const formattingSpec =
        cellValue.analyticsFormattingSpec ?? config.analyticsNumberFormattingSpec;

      if (formattingSpec) {
        const formattedCellValue = formatNumberWithSpec(value, formattingSpec, {
          locale,
          translate,
        });
        formattedNode =
          formattingSpec.icon === NumberIcon.Robux ? (
            <InlinePriceWithRobuxIcon price={formattedCellValue} />
          ) : (
            formattedCellValue
          );
      }
      const comparisonChip = comparisonChipSpec ? <ComparisonChip {...comparisonChipSpec} /> : null;
      return comparisonChip ? (
        <Flex
          alignItems='center'
          gap={8}
          justifyContent={cellAlignmentToJustifyContent(cellContentAlignment)}>
          {comparisonChip}
          {formattedNode}
        </Flex>
      ) : (
        formattedNode
      );
    }
    case ColumnType.Timestamp: {
      const { value, format } = cellValue;
      const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : value;
      // return em dash if date is invalid
      if (Number.isNaN(date.getTime())) {
        return '\u2014';
      }

      return format
        ? dateTimeFormatter(locale).getCustomDateTime(date, format)
        : formatMediumDateTime(date, locale);
    }
    case ColumnType.Date: {
      return formatMediumDate(cellValue.value, locale);
    }
    case ColumnType.RawJSONString: {
      const rawValue = cellValue.value;
      let fullCode = rawValue;
      let codeSnippet = rawValue;
      try {
        const parsedJSON: unknown = JSON.parse(rawValue);
        fullCode = JSON.stringify(parsedJSON, null, 2) ?? '';
        codeSnippet = JSON.stringify(parsedJSON) ?? '';
      } catch {
        // Malformed JSON — fall back to rendering the raw string as-is
      }
      return (
        <HighlightingCodeBlock
          code={fullCode}
          codePreviewSnippet={codeSnippet}
          language={HighlightingCodeBlockLanguage.JSON}
          secondaryActionButton={
            <CopyRawJSONButton
              onClick={() => {
                void navigator.clipboard.writeText(fullCode);
              }}
            />
          }
        />
      );
    }
    case ColumnType.TextWithTooltip: {
      return (
        <GenericCellContentWithTooltip
          content={cellValue.text}
          tooltip={cellValue?.tooltip}
          Icon={cellValue?.Icon}
          align={cellContentAlignment}
        />
      );
    }
    case ColumnType.TextWithDisplayValue: {
      return cellValue.displayValue;
    }
    case ColumnType.TextWithLink: {
      return (
        <Link
          className='!content-link ![font-weight:var(--font-weight-500)]'
          target={cellValue.newTab ? '_blank' : undefined}
          isExternal={false}
          href={cellValue.href}
          onClick={cellValue.onClick}>
          {cellValue.text}
        </Link>
      );
    }
    case ColumnType.Other:
      return cellValue.value;
    case ColumnType.Selection: {
      const { rowKey, checked, disabled, indeterminate, onChange, tooltip } = cellValue;
      const checkboxComponent = (
        <Checkbox
          size='Medium'
          placement='Start'
          className='!inline-flex size-700 items-center justify-center'
          aria-label={resolveTableColumnTitle(translate, config.titleKey, config.titleOverride)}
          value={rowKey}
          isChecked={indeterminate ? 'indeterminate' : checked}
          isDisabled={disabled}
          onCheckedChange={
            onChange ? (givenChecked) => onChange(rowKey, givenChecked === true) : undefined
          }
        />
      );
      return tooltip ? (
        <Tooltip title={tooltip} position='right-center' delayDurationMs={100}>
          <TooltipTrigger asChild>
            {/** Need to wrap Checkbox with a <span> element because
             * Tooltip component does not work on a disabled checkbox with pointer-event: none
             */}
            <span>{checkboxComponent}</span>
          </TooltipTrigger>
        </Tooltip>
      ) : (
        checkboxComponent
      );
    }
    case ColumnType.Actions: {
      return (
        <ActionColumnCell
          cellValue={cellValue}
          align={cellContentAlignment}
          isRowSelected={isRowSelected}
        />
      );
    }
    case ColumnType.Image: {
      const {
        src,
        onClick,
        width,
        height,
        displayTextForSummaryRow,
        dataId,
        description,
        text,
        link,
      } = cellValue;

      if (forCellInSummaryRow) {
        return displayTextForSummaryRow;
      }

      const imageButton = (
        <Button
          variant='Utility'
          onClick={onClick}
          isDisabled={!onClick}
          className='!opacity-[1] !bg-none !padding-none radius-xsmall min-width-0 max-width-full [&>div]:hidden'
          aria-label={
            typeof text === 'string'
              ? text
              : typeof description === 'string'
                ? description
                : translate(translationKey('Label.Image', TranslationNamespace.Analytics))
          }
          style={{
            backgroundImage: `url(${src})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            width: width ?? '100%',
            height: height ?? '100%',
            aspectRatio: width && height ? `${width}/${height}` : undefined,
          }}
          data-id={dataId}
        />
      );

      // If we have text, render image and text together, with any description
      // as a caption under the text
      if (text) {
        const textContent = link ? (
          <Link href={link}>{text}</Link>
        ) : (
          <span className='text-body-large'>{text}</span>
        );
        return (
          <Flex alignItems='center' gap={8}>
            {imageButton}
            {description ? (
              <Flex flexDirection='column'>
                {textContent}
                <span className='text-body-small content-muted'>{description}</span>
              </Flex>
            ) : (
              textContent
            )}
          </Flex>
        );
      }

      return description ? (
        <span>
          {imageButton}
          <span className='text-body-large margin-left-small'>{description}</span>
        </span>
      ) : (
        imageButton
      );
    }
    case ColumnType.Status: {
      const { inlineText, inlineInfoTooltip } = cellValue;
      const statusChip =
        inlineText || inlineInfoTooltip ? (
          // With little room, the text moves under the chip as a whole instead of breaking up
          // into one or two characters a line.
          <div className='flex items-center [flex-wrap:wrap] gap-x-medium gap-y-xsmall'>
            <StatusChip status={cellValue} />
            {inlineText ? (
              <span className='text-body-small [white-space:nowrap]'>{inlineText}</span>
            ) : (
              <Tooltip title={inlineInfoTooltip} position='top-center' delayDurationMs={100}>
                <TooltipTrigger asChild>
                  <IconButton
                    ariaLabel={inlineInfoTooltip ?? ''}
                    icon='icon-regular-circle-i'
                    size='XSmall'
                    className='!size-500'
                    variant='Utility'
                  />
                </TooltipTrigger>
              </Tooltip>
            )}
          </div>
        ) : (
          <StatusChip status={cellValue} />
        );
      if (cellValue.subText || cellValue.hoverSubText) {
        return (
          <div>
            {statusChip}
            {cellValue.subText && (
              <div className='text-body-small content-muted'>{cellValue.subText}</div>
            )}
            {cellValue.hoverSubText && (
              <div data-row-hover-reveal className='text-body-small content-muted'>
                {cellValue.hoverSubText}
              </div>
            )}
          </div>
        );
      }
      return statusChip;
    }
    case ColumnType.TextWithIcon: {
      let icon = null;
      const { tooltip, value } = cellValue;
      if (!tooltip) {
        return value;
      }
      const { severity, message } = tooltip;
      switch (severity) {
        case 'error':
          icon = (
            <Icon
              name='icon-regular-triangle-exclamation'
              size='XSmall'
              className='content-system-alert'
            />
          );
          break;
        case 'warning':
          icon = (
            <Icon
              name='icon-filled-triangle-exclamation'
              size='XSmall'
              className='content-system-warning'
            />
          );
          break;
        default: {
          const exhaustiveCheck: never = severity;
          throw new Error(`Unhandled severity: ${String(exhaustiveCheck)}`);
        }
      }

      return (
        <Flex alignItems='center' gap={8}>
          <span className='text-body-large'>{value}</span>
          <Tooltip title={message} position='bottom-center' delayDurationMs={100}>
            <TooltipTrigger asChild>{icon}</TooltipTrigger>
          </Tooltip>
        </Flex>
      );
    }
    case ColumnType.Code: {
      if (cellValue.renderMode === 'editor') {
        return (
          <CodeEditor
            value={cellValue.value}
            language={cellValue.language}
            readOnly
            isInDiffContext={cellValue.isInDiffContext}
            height='auto'
          />
        );
      }
      return (
        <CodeColumnCell
          value={cellValue.value}
          language={cellValue.language}
          useMonoFont={cellValue.useMonoFont}
          tooltip={cellValue.tooltip}
        />
      );
    }
    case ColumnType.CodeDiff: {
      return (
        <DiffCodeEditor
          original={cellValue.original}
          modified={cellValue.modified}
          language={cellValue.language ?? CodeEditorSupportedLanguages.Json}
          readOnly
          height='auto'
        />
      );
    }
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unhandled column type: ${String(exhaustiveCheck)}`);
    }
  }
};

export default formatCellContent;
