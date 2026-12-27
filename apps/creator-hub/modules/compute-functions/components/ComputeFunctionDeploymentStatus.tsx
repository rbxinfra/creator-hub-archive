import type { FC } from 'react';
import { StatusBadge } from '@rbx/foundation-ui';
import type { TStatusBadgeVariant } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useComputeFunctionCreator } from '../hooks/useComputeFunctions';
import useComputeFunctionStatus from '../hooks/useComputeFunctionStatus';
import type { ComputeFunctionDeploymentState } from '../types/ComputeFunctionDeploymentStatus';

type ComputeFunctionDeploymentStatusProps = {
  universeId: number;
  assetId: number;
  /** Latest asset version, to tell when the latest upload isn't the one deployed. */
  latestVersion?: number;
};

const BadgeVariants: Record<ComputeFunctionDeploymentState, TStatusBadgeVariant> = {
  Running: 'Success',
  Deploying: 'Warning',
  Stopping: 'Warning',
  Failed: 'Alert',
  Stopped: 'Standard',
  NotDeployed: 'Standard',
};

/**
 * Whether the function is actually running, read from the deployment rather than config.json.
 * Shown next to the version, so it names a version only when it isn't the latest.
 */
const ComputeFunctionDeploymentStatus: FC<ComputeFunctionDeploymentStatusProps> = ({
  universeId,
  assetId,
  latestVersion,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  // compute-function-service only answers the function's user owner for now.
  const creator = useComputeFunctionCreator();
  const isUserOwned = creator != null && 'userId' in creator;
  const { data, isLoading } = useComputeFunctionStatus(universeId, assetId, isUserOwned);

  if (!isUserOwned) {
    return null;
  }
  if (isLoading) {
    return (
      <StatusBadge
        shape='Box'
        size='XSmall'
        label={tPendingTranslation(
          'Checking status…',
          'Shown next to the compute function version while its deployment status loads',
          translationKey('Label.DeploymentLoading', TranslationNamespace.ComputeFunctions),
        )}
      />
    );
  }
  // A failed poll keeps the last known status; this shows only when there's none.
  if (data?.state == null) {
    return (
      <StatusBadge
        shape='Box'
        size='XSmall'
        label={tPendingTranslation(
          'Status unavailable',
          'Shown next to the compute function version when its deployment status fails to load',
          translationKey('Error.DeploymentStatus', TranslationNamespace.ComputeFunctions),
        )}
      />
    );
  }

  const { state, version } = data;
  const isOtherVersion = version > 0 && latestVersion != null && version !== latestVersion;
  const versionText = String(version);
  const label = (() => {
    switch (state) {
      case 'Running':
        return isOtherVersion
          ? tPendingTranslation(
              'Running version {version}',
              'Deployment status next to the version: an older version of the compute function is running. {version} is the running version number',
              translationKey(
                'Label.DeploymentRunningVersion',
                TranslationNamespace.ComputeFunctions,
              ),
              { version: versionText },
            )
          : tPendingTranslation(
              'Running',
              'Deployment status next to the version: this version of the compute function is running',
              translationKey('Label.DeploymentRunning', TranslationNamespace.ComputeFunctions),
            );
      case 'Deploying':
        return tPendingTranslation(
          'Deploying',
          'Deployment status next to the version: the compute function is starting',
          translationKey('Label.DeploymentDeploying', TranslationNamespace.ComputeFunctions),
        );
      case 'Stopping':
        return tPendingTranslation(
          'Stopping',
          'Deployment status next to the version: the compute function is being stopped',
          translationKey('Label.DeploymentStopping', TranslationNamespace.ComputeFunctions),
        );
      case 'Stopped':
        return tPendingTranslation(
          'Stopped',
          'Deployment status next to the version: the compute function is not running',
          translationKey('Label.DeploymentStopped', TranslationNamespace.ComputeFunctions),
        );
      case 'NotDeployed':
        return tPendingTranslation(
          'Not deployed',
          'Deployment status next to the version: no version of the compute function has been deployed',
          translationKey('Label.DeploymentNotDeployed', TranslationNamespace.ComputeFunctions),
        );
      case 'Failed':
        return tPendingTranslation(
          'Deployment failed',
          'Deployment status next to the version: the compute function could not be started or stopped',
          translationKey('Label.DeploymentFailed', TranslationNamespace.ComputeFunctions),
        );
      default: {
        const exhaustiveCheck: never = state;
        throw new Error(`Unhandled deployment state: ${JSON.stringify(exhaustiveCheck)}`);
      }
    }
  })();

  return <StatusBadge shape='Box' size='XSmall' variant={BadgeVariants[state]} label={label} />;
};

export default ComputeFunctionDeploymentStatus;
