import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const useCheckAge = () => {
  const response = useQuery({
    queryKey: ['rightsClient/checkAge'],
    queryFn: async () => {
      return rightsClient.checkAge();
    },
  });
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { success: !!response.data?.success, ...response };
};

export default useCheckAge;
