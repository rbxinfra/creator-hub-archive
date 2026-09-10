import { useTranslation } from '@rbx/intl';
import { Accordion, AccordionDetails, Grid, Typography, AccordionSummary } from '@rbx/ui';
import type { ScopesConfigurationResponse } from '@modules/clients/applicationAuthorization';
import PermissionsPanel from './PermissionsPanel';
import RedirectUrisPanel from './RedirectUrisPanel';
import ReviewSubmissionPanel from './ReviewSubmissionPanel';
import SummaryGeneralInformationPanel from './SummaryGeneralInformationPanel';
import useSummaryPanelStyles from './SummaryPanel.styles';

interface SummaryPanelProps {
  allowedScopes: { [name: string]: Set<string> };
  setAllowedScopesHandler: (
    allowedScopes: { [name: string]: Set<string> },
    isInit: boolean,
  ) => void;
  name: string;
  description: string;
  imageAssetId: number | null;
  imageUrl?: string;
  tosUri: string;
  privacyPolicyUri: string;
  entryPointUri: string;
  setAppNameHandler: (name: string) => void;
  setAppDescriptionHandler: (description: string) => void;
  setAppImageFileHandler: (imageFile: File | null) => void;
  setAppTosUriHandler: (tosUri: string) => void;
  setAppPrivacyPolicyUriHandler: (privacyPolicyUri: string) => void;
  setAppEntryPointUriHandler: (privacyPolicyUri: string) => void;
  requestedCategory: string;
  videoUri: string;
  categoryJustification: string;
  setRequestedCategoryHandler: (category: string) => void;
  setScopeConfigurationHandler: (scopeConfiguration: ScopesConfigurationResponse) => void;
  setVideoUriHandler: (videoUri: string) => void;
  setCategoryJustificationHandler: (justification: string) => void;
  redirectUris: string[];
  setRedirectUrisHandler: (redirectUris: string[]) => void;
  isEditActive?: boolean;
  isFirstPartyApp?: boolean;
}

const SummaryPanel = ({
  allowedScopes,
  setAllowedScopesHandler,
  name,
  description,
  imageAssetId,
  imageUrl,
  tosUri,
  privacyPolicyUri,
  entryPointUri,
  setAppNameHandler,
  setAppDescriptionHandler,
  setAppImageFileHandler,
  setAppTosUriHandler,
  setAppPrivacyPolicyUriHandler,
  redirectUris,
  setRedirectUrisHandler,
  setAppEntryPointUriHandler,
  requestedCategory,
  videoUri,
  categoryJustification,
  setRequestedCategoryHandler,
  setScopeConfigurationHandler,
  setVideoUriHandler,
  setCategoryJustificationHandler,
  isEditActive,
  isFirstPartyApp,
}: SummaryPanelProps) => {
  const {
    classes: { header, permissionsPanel, accordionPanel, firtAccordionPanel },
  } = useSummaryPanelStyles();
  const { translate } = useTranslation();
  return (
    <>
      <Grid classes={{ root: firtAccordionPanel }}>
        <Accordion defaultExpanded className={accordionPanel}>
          <AccordionSummary>
            <Typography classes={{ root: header }} variant='h6'>
              {translate('Label.GeneralInformation')}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <SummaryGeneralInformationPanel
              name={name}
              description={description}
              imageAssetId={imageAssetId}
              imageUrl={imageUrl}
              tosUri={tosUri}
              privacyPolicyUri={privacyPolicyUri}
              entryPointUri={entryPointUri}
              setAppNameHandler={setAppNameHandler}
              setAppDescriptionHandler={setAppDescriptionHandler}
              setAppImageFileHandler={setAppImageFileHandler}
              setAppTosUriHandler={setAppTosUriHandler}
              setAppPrivacyPolicyUriHandler={setAppPrivacyPolicyUriHandler}
              isEditActive={isEditActive}
              setAppEntryPointUriHandler={setAppEntryPointUriHandler}
            />
          </AccordionDetails>
        </Accordion>
      </Grid>
      <Grid classes={{ root: accordionPanel }}>
        <Accordion defaultExpanded>
          <AccordionSummary>
            <Typography classes={{ root: header }} variant='h6'>
              {translate('Label.Permissions')}
            </Typography>
          </AccordionSummary>
          <AccordionDetails classes={{ root: permissionsPanel }}>
            <PermissionsPanel
              allowedScopes={allowedScopes}
              setAllowedScopesHandler={setAllowedScopesHandler}
              requestedCategory={requestedCategory}
              setRequestedCategoryHandler={setRequestedCategoryHandler}
              setScopeConfigurationHandler={setScopeConfigurationHandler}
              isEditActive={isEditActive}
              isFirstPartyApp={isFirstPartyApp}
            />
          </AccordionDetails>
        </Accordion>
      </Grid>
      <Grid classes={{ root: accordionPanel }}>
        <Accordion defaultExpanded>
          <AccordionSummary>
            <Typography classes={{ root: header }} variant='h6'>
              {translate('Label.RedirectUris')}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <RedirectUrisPanel
              redirectUris={redirectUris}
              setRedirectUrisHandler={setRedirectUrisHandler}
              isEditActive={isEditActive}
            />
          </AccordionDetails>
        </Accordion>
      </Grid>
      {!isFirstPartyApp && (
        <Grid classes={{ root: accordionPanel }}>
          <Accordion defaultExpanded>
            <AccordionSummary>
              <Typography classes={{ root: header }} variant='h6'>
                {translate('Label.ReviewSubmission')}
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <ReviewSubmissionPanel
                videoUri={videoUri}
                categoryJustification={categoryJustification}
                setVideoUriHandler={setVideoUriHandler}
                setCategoryJustificationHandler={setCategoryJustificationHandler}
                isEditActive={isEditActive}
              />
            </AccordionDetails>
          </Accordion>
        </Grid>
      )}
    </>
  );
};

export default SummaryPanel;
