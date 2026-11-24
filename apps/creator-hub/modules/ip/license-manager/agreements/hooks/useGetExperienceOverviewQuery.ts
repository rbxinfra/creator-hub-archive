import { useQuery } from '@tanstack/react-query';
import { ExperienceOverviewStatus } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { GET_EXPERIENCE_OVERVIEW_QUERY_KEY } from '../../queryKeys';

export type ExperienceOverviewDisplaySection = {
  key: string;
  title: string;
  text: string;
};

export type ExperienceOverview =
  | {
      status: typeof ExperienceOverviewStatus.Ready;
      version: string;
      sections: ExperienceOverviewDisplaySection[];
    }
  | { status: typeof ExperienceOverviewStatus.Unavailable; version: string; sections: [] };

interface UseGetExperienceOverviewQueryParams {
  agreementCandidateId?: string;
  /** Defaults to false. */
  enabled?: boolean;
}

/**
 * Fetches the generated experience overview for an agreement candidate.
 *
 * Any status other than Ready, or a Ready response with no renderable sections, is normalized to
 * Unavailable so new backend statuses degrade to the empty state.
 */
export const useGetExperienceOverviewQuery = ({
  agreementCandidateId,
  enabled: enabledOption = false,
}: UseGetExperienceOverviewQueryParams) => {
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useQuery({
    queryKey: GET_EXPERIENCE_OVERVIEW_QUERY_KEY(accountId, agreementCandidateId),
    queryFn: async (): Promise<ExperienceOverview> => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      if (!agreementCandidateId) {
        throw new Error('Missing agreement candidate ID');
      }

      const response = await contentLicensingClient.getExperienceOverviewByAgreementCandidate(
        accountId,
        agreementCandidateId,
      );
      const version = response.version ?? '';
      const sections = (response.sections ?? [])
        .map((section, index) => ({
          key: section.key ?? String(index),
          title: section.title?.trim() ?? '',
          text: section.text?.trim() ?? '',
        }))
        .filter((section) => section.text.length > 0);

      if (response.status !== ExperienceOverviewStatus.Ready || sections.length === 0) {
        return { status: ExperienceOverviewStatus.Unavailable, version, sections: [] };
      }
      return { status: ExperienceOverviewStatus.Ready, version, sections };
    },
    enabled: !!accountId && !!agreementCandidateId && enabledOption,
    staleTime: Infinity,
  });
};
