import { useCallback, useState } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import type { ClaimItemDiscoveredFromEnum, IPContent } from '@rbx/client-rights/v1';
import { AccountAccountTypeEnum, ClaimItemSourceEnum } from '@rbx/client-rights/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid, MenuItem, Select, TextField, Typography, makeStyles } from '@rbx/ui';
import type { Doc } from '@modules/miscellaneous/components/uploaders/components/MultiDocumentUploader/MultiDocumentUploader';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../../../../components/AccountProvider';
import parseContentUrl, { ContentURLType } from '../../../helpers/parseContentUrl';
import parseUrl from '../../../helpers/parseUrl';
import useContentPermissions from '../../../hooks/useContentPermissions';
import type { ClaimRequest } from '../../../types/types';
import OriginalContentSection from '../../common/OriginalContentSection';
import type { ReportType } from '../../createRemovalRequest/ReportTypeSection';
import { DocumentUploader } from '../../documents/DocumentForm';

const PlaceholderCreationLink = `https://www.${process.env.robloxSiteDomain}/games/1234567891/Roblox-Game`;
const CopyrightEmail = 'copyright_agent@roblox.com';
const MaxClaimRequests = 250;

export interface SingleCreationFields {
  creationSource: ClaimItemSourceEnum;
  myCreationLink: string;
  /** The trademark selected as original content when reporting trademark infringement. */
  myTrademarkContent?: IPContent;
  description: string;
  documents: Doc[];
  infringingCreationsLink: string;
  discoveredFrom: ClaimItemDiscoveredFromEnum;
}

export interface AddClaimStepOneProps {
  claimRequests: ClaimRequest[];
  reportType: ReportType;
}

const useStyles = makeStyles()(() => ({
  select: {
    width: '100%',
  },
}));

/**
 * EditSingleCreationForm presents a separate form that lets you edit a single creation
 */
const EditSingleCreationForm = ({ claimRequests, reportType }: AddClaimStepOneProps) => {
  const { ready, translate } = useTranslation();
  const contentPermissions = useContentPermissions();
  const [infCreationsErrorLines, setInfCreationsErrorLines] = useState<number[]>([]);
  const { account } = useCurrentAccountContext();
  const isOffPlatformSourceEnabled =
    account && account.accountType === AccountAccountTypeEnum.Corporate;
  const { classes: styles } = useStyles();
  const {
    control,
    formState: { errors },
    trigger,
    watch,
    setValue,
  } = useFormContext<SingleCreationFields>();
  const remainingClaimRequests = Math.max(0, MaxClaimRequests - claimRequests.length);
  const selectedTrademark = watch('myTrademarkContent');

  const handleSelectTrademark = useCallback(
    (trademark: IPContent) => {
      setValue('myTrademarkContent', trademark, { shouldDirty: true });
    },
    [setValue],
  );

  const handleRemoveTrademark = useCallback(() => {
    setValue('myTrademarkContent', undefined, { shouldDirty: true });
  }, [setValue]);

  const infringingCreationsLinkError = () => {
    if (!errors.infringingCreationsLink) {
      return null;
    }
    const fieldError = errors.infringingCreationsLink;
    if (fieldError.type === 'required') {
      return translate('Error.InfringingLinksRequiredClaims', {
        limit: remainingClaimRequests.toString(),
      });
    }
    if (fieldError.type === 'count') {
      return translate('Error.InfringingLinksCount', {
        count: remainingClaimRequests.toString(),
      });
    }
    if (fieldError.type === 'format') {
      let validLinks = '';
      if (infCreationsErrorLines.length === 0) {
        validLinks = translate('Error.LinkMustBeValid');
      }
      if (infCreationsErrorLines.length > 1) {
        const linesStr = infCreationsErrorLines
          .slice(0, infCreationsErrorLines.length - 1)
          .join(', ');
        const lastLine = infCreationsErrorLines[infCreationsErrorLines.length - 1];
        validLinks = translate('Error.LinksOnLinesMustBeValid', {
          linesStr,
          lastLine: lastLine.toString(),
        });
      } else {
        validLinks = translate('Error.LinkOnLineMustBeValid', {
          line: infCreationsErrorLines[0].toString(),
        });
      }
      const unsupported = translate('Error.UnsupportedLinkType', {
        copyrightEmail: CopyrightEmail,
      });
      return `${validLinks}. ${unsupported}`;
    }
    return null;
  };

  const myCreationLinkError = () => {
    if (errors.myCreationLink?.type === 'required') {
      return translate('Error.MyCreationLinkRequired');
    }
    if (errors.myCreationLink?.type === 'format') {
      const validLinks = translate('Error.LinkMustBeValid');
      const unsupported = translate('Error.UnsupportedLinkType', {
        copyrightEmail: CopyrightEmail,
      });

      return watch('creationSource') === ClaimItemSourceEnum.OutsideOfRoblox
        ? translate('Error.LinkMustBeValidUrl')
        : `${validLinks}. ${unsupported}`;
    }
    if (errors.myCreationLink?.type === 'ownership') {
      return translate('Error.LinkYourOwnContent');
    }
    return null;
  };

  if (!ready) {
    return null;
  }
  return (
    <Grid container direction='column'>
      <Grid item XSmall container spacing={3} marginBottom='40px'>
        <OriginalContentSection
          reportType={reportType}
          selectedTrademark={selectedTrademark}
          onSelectTrademark={handleSelectTrademark}
          onRemoveTrademark={handleRemoveTrademark}>
          <>
            {isOffPlatformSourceEnabled && (
              <Grid item XSmall={12} Large={12}>
                <Controller
                  name='creationSource'
                  control={control}
                  rules={{
                    validate: {
                      required: (value) => !!value,
                    },
                  }}
                  render={({ field }) => (
                    <Select
                      {...field}
                      className={styles.select}
                      error={!!errors.creationSource}
                      required
                      id='typeSelect'
                      label={translate('Label.SourceOfYourCreation')}
                      onChange={(e) => {
                        field.onChange(e);
                        void trigger(['myCreationLink', 'infringingCreationsLink']);
                      }}
                      helperText={
                        errors.creationSource && translate('Error.SourceCreationRequired')
                      }>
                      <MenuItem value={ClaimItemSourceEnum.OnRoblox}>
                        {translate('Label.OnRoblox')}
                      </MenuItem>
                      <MenuItem value={ClaimItemSourceEnum.OutsideOfRoblox}>
                        {translate('Label.OutsideOfRoblox')}
                      </MenuItem>
                    </Select>
                  )}
                />
              </Grid>
            )}
            <Grid item XSmall={12} Large={12}>
              <Controller
                name='myCreationLink'
                control={control}
                rules={{
                  validate: {
                    required: (value) => {
                      return (
                        watch('creationSource') === ClaimItemSourceEnum.OutsideOfRoblox ||
                        value.length > 0
                      );
                    },
                    format: (value) => {
                      // 'current' because it relies on the latest ref value
                      const currentIsOffRoblox =
                        watch('creationSource') === ClaimItemSourceEnum.OutsideOfRoblox;
                      return (
                        (currentIsOffRoblox && value.length === 0) ||
                        parseUrl(value) ||
                        parseContentUrl(value, ContentURLType.Original).error.length === 0
                      );
                    },
                    ownership: async (value) => {
                      // 'current' because it relies on the latest ref value
                      const currentIsOffRoblox =
                        watch('creationSource') === ClaimItemSourceEnum.OutsideOfRoblox;
                      return currentIsOffRoblox || contentPermissions.mutateAsync(value);
                    },
                  },
                }}
                render={({ field }) => {
                  const label =
                    watch('creationSource') === ClaimItemSourceEnum.OutsideOfRoblox
                      ? translate('Label.LinkToYourNonRobloxCreation')
                      : translate('Label.LinkToYourRobloxCreation');
                  return (
                    <TextField
                      {...field}
                      id='my-creation-link'
                      data-testid='my-creation-link'
                      label={label}
                      placeholder={PlaceholderCreationLink}
                      fullWidth
                      error={!!errors.myCreationLink}
                      helperText={myCreationLinkError()}
                    />
                  );
                }}
              />
            </Grid>
          </>
        </OriginalContentSection>
        {/* This is to support 60% width for normal screens, 100% width for small ones or sliding modal */}
        <Grid item XSmall={0} Large={4} />
        <Grid item XSmall={12} Large={12}>
          <Typography variant='h5'>{translate('Label.CreationsYoureClaiming')}</Typography>
        </Grid>
        <Grid item XSmall={12} Large={12}>
          <Controller
            name='infringingCreationsLink'
            control={control}
            rules={{
              validate: {
                required: (value) => value.length > 0,
                format: (value: string) => {
                  setInfCreationsErrorLines([]);
                  return parseContentUrl(value, ContentURLType.Infringing).error.length === 0;
                },
              },
            }}
            render={({ field }) => (
              <TextField
                {...field}
                id='infringing-creations-link'
                data-testid='infringing-creations-link'
                label={`${translate('Label.LinkToInfringingCreation')}*`}
                autoComplete='off'
                placeholder={PlaceholderCreationLink}
                fullWidth
                error={!!errors.infringingCreationsLink}
                helperText={infringingCreationsLinkError()}
              />
            )}
          />
        </Grid>
        <Grid item XSmall={12} Large={12}>
          <Controller
            name='description'
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                id='description'
                label={translate('Label.Description')}
                placeholder={translate('Description.Description')}
                fullWidth
                multiline
                error={!!errors.description}
                helperText={errors.description?.message}
              />
            )}
          />
        </Grid>
        <Grid item XSmall={0} Large={4} />
        <Grid item XSmall={12} Large={12}>
          <DocumentUploader
            translate={translate}
            maxCount={6}
            placeholder={translate('Label.DragHereToUpload')}
            acceptedMIMETypes={['application/pdf', 'image/jpeg', 'image/png']}
            required={false}
          />
        </Grid>
      </Grid>
    </Grid>
  );
};

export default withTranslation(EditSingleCreationForm, [TranslationNamespace.RightsPortal]);
