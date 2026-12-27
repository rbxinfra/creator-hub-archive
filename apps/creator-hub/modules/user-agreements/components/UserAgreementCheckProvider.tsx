import type { FunctionComponent, PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { dontShowAgreementPaths } from '../constants';

const UserAgreementCheckContext = createContext({
  isPending: false,
  completeCheck: () => {},
});

export const useUserAgreementCheck = () => useContext(UserAgreementCheckContext);

/** Keeps page-level consent prompts behind the app's initial agreement check. */
const UserAgreementCheckProvider: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const { pathname } = useRouter();
  const [isPending, setIsPending] = useState(true);
  const completeCheck = useCallback(() => setIsPending(false), []);
  const isExcludedPath = dontShowAgreementPaths.some((path) => pathname.startsWith(path));
  const value = useMemo(
    () => ({ isPending: isPending && !isExcludedPath, completeCheck }),
    [isPending, isExcludedPath, completeCheck],
  );

  return (
    <UserAgreementCheckContext.Provider value={value}>
      {children}
    </UserAgreementCheckContext.Provider>
  );
};

export default UserAgreementCheckProvider;
