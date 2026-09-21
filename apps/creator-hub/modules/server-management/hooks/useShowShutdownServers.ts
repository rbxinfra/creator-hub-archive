import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';

const useShowShutdownServers = (): boolean => {
  const { settings, isFetched } = useSettings();

  return isFetched && settings.serverManagementShowShutdownServers;
};

export default useShowShutdownServers;
