import { type FC, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Link, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { agenticAccessQueryKey, useSaveAgenticAccess } from './agenticAccessQueries';
import useAgenticAccessCopy from './useAgenticAccessCopy';

type Props = { userId: number; enabled: boolean; isRefreshing: boolean; refreshFailed: boolean };

export const AgenticAccessSettings: FC<Props> = ({
  userId,
  enabled,
  isRefreshing,
  refreshFailed,
}) => {
  const copy = useAgenticAccessCopy();
  const { tPendingHtmlTranslation, translateWithNamespace } =
    useTranslationWrapper(useTranslation());
  const save = useSaveAgenticAccess(userId);
  const queryClient = useQueryClient();
  const { mutate, reset } = save;
  const retry = useCallback(() => {
    reset();
    void queryClient.invalidateQueries({ queryKey: agenticAccessQueryKey(userId) });
  }, [reset, queryClient, userId]);

  return (
    <div className='flex flex-col gap-xlarge'>
      <div className='flex flex-col gap-medium'>
        <h2 className='margin-none text-heading-small content-emphasis'>{copy.models}</h2>
        <p className='margin-none text-body-medium content-default'>
          {tPendingHtmlTranslation(
            'Let AI agents - MCP clients connected to the Studio MCP server, such as Claude, Cursor, and Codex - call third-party generation models on your behalf. Third-party generations are paid in Robux from your account, and agents always show the cost and ask before charging you. {learnMoreStart}Learn more{learnMoreEnd}',
            'Introduction to paid third-party generation models; {learnMoreStart} and {learnMoreEnd} wrap the documentation link',
            translationKey('Description.AgenticModelsIntro', TranslationNamespace.Settings),
            [
              {
                opening: 'learnMoreStart',
                closing: 'learnMoreEnd',
                content: (chunks) => (
                  <Link href='' variant='Inline' isExternal={false} className='content-link'>
                    {chunks}
                  </Link>
                ),
              },
            ],
          )}
        </p>
      </div>
      <div className='flex items-start gap-large padding-xlarge radius-large stroke-default stroke-thin bg-surface-100'>
        <Toggle
          size='Large'
          className='shrink-0'
          aria-labelledby='agentic-access-toggle-label'
          aria-describedby='agentic-access-terms'
          isChecked={enabled}
          isDisabled={save.isPending || isRefreshing || refreshFailed}
          onCheckedChange={mutate}
        />
        <div className='flex min-width-0 flex-col gap-medium'>
          <h3
            id='agentic-access-toggle-label'
            className='margin-none text-title-large content-emphasis'>
            {copy.toggle}
          </h3>
          <p id='agentic-access-terms' className='margin-none text-body-medium content-default'>
            {tPendingHtmlTranslation(
              "Turning this on means you accept the {termsStart}Third-Party API Services Terms{termsEnd}, including the End User Agreement terms. If you turn it off, agents can't call any third-party model.",
              'Legal consent description; {termsStart} and {termsEnd} wrap the Third-Party API Services Terms link accepted by enabling the toggle',
              translationKey('Description.AgenticConsent', TranslationNamespace.Settings),
              [
                {
                  opening: 'termsStart',
                  closing: 'termsEnd',
                  content: (chunks) => (
                    <Link href='' variant='Inline' isExternal={false} className='content-link'>
                      {chunks}
                    </Link>
                  ),
                },
              ],
            )}
          </p>
          {enabled && (
            <div className='flex wrap items-center gap-medium'>
              <Badge
                variant='Success'
                size='XSmall'
                icon='icon-regular-check'
                label={copy.agreed}
                className='[&>span]:content-system-success'
              />
              <Link href='' isExternal={false} className='content-link'>
                {copy.viewAgreement}
              </Link>
            </div>
          )}
        </div>
      </div>
      {((save.isError && enabled !== save.variables) || refreshFailed) && (
        <Alert
          severity='Error'
          variant='Feedback'
          hasCloseAffordance={false}
          primaryActionLabel={translateWithNamespace(
            TranslationNamespace.Error,
            'Action.FailedToLoadPage',
          )}
          onPrimaryAction={retry}>
          {refreshFailed ? copy.loadFailed : copy.saveFailed}
        </Alert>
      )}
    </div>
  );
};
