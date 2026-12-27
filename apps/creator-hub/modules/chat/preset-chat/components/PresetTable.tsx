import type { FunctionComponent } from 'react';
import { useCallback, useRef } from 'react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { move } from '@dnd-kit/helpers';
import type { DragEndEvent } from '@dnd-kit/react';
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react';
import {
  Button,
  Icon,
  Link,
  Table,
  TableBody,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { QUICK_WORDS_DOCS_URL } from '../constants/presetChatConstants';
import type { Preset, PresetStatus } from '../types';
import PresetRow from './PresetRow';

const DRAG_ACTIVATION_DISTANCE_PX = 5;
const PRESET_LIST_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: DRAG_ACTIVATION_DISTANCE_PX }),
    ],
  }),
  KeyboardSensor,
];

type PresetTableProps = {
  presets: Preset[];
  minPresetsPerCategory: number;
  maxPresetsPerCategory: number;
  onAddPreset: () => void;
  onDeletePreset: (presetId: string) => void;
  onUpdatePresetText: (presetId: string, text: string) => void;
  onReorderPresets: (presetIds: string[]) => void;
  onDeleteCategory: () => void;
  canAddPreset: boolean;
  isDisabled?: boolean;
  overrideStatus?: PresetStatus;
};

const PresetTable: FunctionComponent<PresetTableProps> = ({
  presets,
  minPresetsPerCategory,
  maxPresetsPerCategory,
  onAddPreset,
  onDeletePreset,
  onUpdatePresetText,
  onReorderPresets,
  onDeleteCategory,
  canAddPreset,
  isDisabled,
  overrideStatus,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  const containerRef = useRef<HTMLTableSectionElement>(null);
  const getContainerElement = useCallback(() => containerRef.current, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { source } = event.operation;
      if (event.canceled || !source) {
        return;
      }
      const presetIds = presets.map((p) => p.id);
      const nextPresetIds = move(presetIds, event);
      if (nextPresetIds !== presetIds) {
        onReorderPresets(nextPresetIds);
      }
    },
    [presets, onReorderPresets],
  );

  const canDelete = presets.length > minPresetsPerCategory;

  return (
    <div className='flex flex-col gap-medium'>
      <div className='stroke-standard stroke-default radius-medium clip [&>div]:bg-none'>
        <DragDropProvider sensors={PRESET_LIST_SENSORS} onDragEnd={handleDragEnd}>
          <Table size='Medium' variant='Divided' hasDivider={false}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell className='[width:215px] [&>div]:!content-emphasis [&>div]:!text-caption-large height-1200'>
                  {translate('Label.QuickWords')}
                </TableHeaderCell>
                <TableHeaderCell className='[&>div]:!content-emphasis [&>div]:!text-caption-large height-1200'>
                  <span className='flex items-center gap-xsmall'>
                    <span>{translate('Label.Status')}</span>
                    <Tooltip
                      position='top-center'
                      title={
                        <span>
                          <span>{translate('Tooltip.StatusInfo')} </span>
                          <Link
                            className='content-link'
                            variant='Inline'
                            href={QUICK_WORDS_DOCS_URL}
                            target='_blank'
                            isExternal={false}>
                            {translate('Action.LearnMore')}
                          </Link>
                        </span>
                      }
                      ariaLabel={translate('Tooltip.StatusInfo')}>
                      <TooltipTrigger asChild>
                        <span
                          aria-label={translate('Tooltip.StatusInfo')}
                          className='flex items-center content-muted cursor-pointer'>
                          <Icon size='Small' name='icon-regular-circle-i' />
                        </span>
                      </TooltipTrigger>
                    </Tooltip>
                  </span>
                </TableHeaderCell>
                <TableHeaderCell>{null}</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody ref={containerRef}>
              {presets.map((preset, index) => (
                <PresetRow
                  key={preset.id}
                  preset={preset}
                  index={index}
                  canDelete={canDelete}
                  isDisabled={isDisabled}
                  overrideStatus={overrideStatus}
                  getContainerElement={getContainerElement}
                  onTextChange={onUpdatePresetText}
                  onDelete={onDeletePreset}
                />
              ))}
            </TableBody>
          </Table>
        </DragDropProvider>
      </div>
      <div className='flex items-center justify-between'>
        <div className='flex items-center gap-medium'>
          <Button
            variant='Standard'
            size='Small'
            isDisabled={!canAddPreset || isDisabled}
            onClick={onAddPreset}>
            {translate('Action.AddPreset')}
          </Button>
          <span className='text-body-small content-emphasis'>
            {translate('Label.PresetCountRequirement', {
              min: String(minPresetsPerCategory),
              max: String(maxPresetsPerCategory),
            })}
          </span>
        </div>
        <Button
          className='!padding-x-medium'
          variant='Standard'
          size='Small'
          isDisabled={isDisabled}
          onClick={onDeleteCategory}>
          {translate('Action.DeleteCategory')}
        </Button>
      </div>
    </div>
  );
};

export default PresetTable;
