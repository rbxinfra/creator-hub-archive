import { useFormContext } from 'react-hook-form';
import type { SessionFilterFormValues, SessionFilters } from '../types/Filters';

const useSessionFilterFormContext = () =>
  useFormContext<SessionFilterFormValues, unknown, SessionFilters>();

export default useSessionFilterFormContext;
