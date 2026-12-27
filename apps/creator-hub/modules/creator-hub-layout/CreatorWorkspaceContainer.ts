import { useEffect } from 'react';
import { useWorkspaces } from '@rbx/creator-hub-navigation';
import useAppBreadcrumbsData from '@modules/navigation/layout/hooks/useAppBreadcrumbsData';

const CreatorWorkspaceContainer: React.FunctionComponent = () => {
  const { currentItemType, isCurrentItemLoading, currentItemGroupId, hasCurrentItemLoadError } =
    useAppBreadcrumbsData();
  const { isLoading, setWorkspaceByGroupId } = useWorkspaces();

  useEffect(() => {
    if (currentItemType && !isCurrentItemLoading && !hasCurrentItemLoadError && !isLoading) {
      setWorkspaceByGroupId(currentItemGroupId ?? null);
    }
  }, [
    currentItemGroupId,
    currentItemType,
    hasCurrentItemLoadError,
    isCurrentItemLoading,
    isLoading,
    setWorkspaceByGroupId,
  ]);

  return null;
};

export default CreatorWorkspaceContainer;
