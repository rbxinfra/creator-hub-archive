import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { useTranslation } from '@rbx/intl';
import { Grid, Link, TextField, Typography } from '@rbx/ui';
import useOAuthMetadata from '../OAuthMetadataContext';
import { isUserAccessedLinkValid } from '../utils/urlValidator';
import useReviewSubmissionPanelStyles from './ReviewSubmissionPanel.styles';

interface ReviewSubmissionPanelProps {
  videoUri: string;
  categoryJustification: string;
  setVideoUriHandler: (videoUri: string) => void;
  setCategoryJustificationHandler: (justification: string) => void;
  isEditActive?: boolean;
}

const ReviewSubmissionPanel = ({
  videoUri,
  categoryJustification,
  setVideoUriHandler,
  setCategoryJustificationHandler,
  isEditActive,
}: ReviewSubmissionPanelProps) => {
  const { translate, translateHTML } = useTranslation();
  const {
    classes: { textfield, body },
  } = useReviewSubmissionPanelStyles();
  const OAuthMetadata = useOAuthMetadata();

  const videoLimit = OAuthMetadata.metadataResponse.maxVideoUriLength ?? 0;
  const justificationLimit = OAuthMetadata.metadataResponse.maxCategoryJustificationLength ?? 0;
  const maxVideoUriLength = videoLimit > 0 ? videoLimit : 2048;
  const maxCategoryJustificationLength = justificationLimit > 0 ? justificationLimit : 1000;

  return (
    <Grid container direction='column'>
      <Grid item classes={{ root: body }}>
        <Typography variant='body1' color='secondary' component='p'>
          {translateHTML('Description.ReviewSubmissionSubheading', [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks) {
                return (
                  <Link
                    href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/cloud/auth/oauth2-registration#submit-for-review`}
                    target='_blank'
                    underline='always'>
                    {chunks}
                  </Link>
                );
              },
            },
          ])}
        </Typography>
      </Grid>
      <TextField
        className={textfield}
        id='reviewVideoUri'
        label={translate('Label.ReviewVideoUrl')}
        value={videoUri}
        onChange={(event) => setVideoUriHandler(event.target.value)}
        error={!isUserAccessedLinkValid(videoUri)}
        helperText={translate('Description.ReviewVideoUrlHelper')}
        inputProps={{ maxLength: maxVideoUriLength }}
        disabled={!isEditActive}
        autoComplete='off'
      />
      <TextField
        className={textfield}
        id='categoryJustification'
        label={translate('Label.CategoryJustification')}
        value={categoryJustification}
        onChange={(event) => setCategoryJustificationHandler(event.target.value)}
        helperText={translate('Description.CategoryJustificationMaxLength', {
          maxLength: maxCategoryJustificationLength.toString(),
        })}
        multiline
        minRows='3'
        maxRows='5'
        inputProps={{ maxLength: maxCategoryJustificationLength }}
        disabled={!isEditActive}
        autoComplete='off'
      />
    </Grid>
  );
};

export default ReviewSubmissionPanel;
