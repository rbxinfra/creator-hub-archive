import type { FunctionComponent } from 'react';
import { Icon, ProgressCircle, VisuallyHidden } from '@rbx/foundation-ui';
import { AssetThumbnailSize, ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import useCreatorPitchAttachmentLabels from '../hooks/useCreatorPitchAttachmentLabels';
import { CreatorPitchAttachmentErrorType, CreatorPitchAttachmentStatus } from '../utils/constants';
import type { CreatorPitchAttachment } from '../utils/creatorPitchAttachmentTypes';

// oxlint-disable-next-line no-underscore-dangle -- Swagger generated enum has underscore
const ATTACHMENT_THUMBNAIL_SIZE = AssetThumbnailSize._768x432;

/**
 * The thumbnails API answers for a moderated asset with flat not-approved art: a light grey glyph
 * on a white plate, always square no matter what size was requested. `contain` keeps the glyph
 * uncropped, and inverting then crushing the contrast turns the plate black and the glyph white so
 * screening it over the tile leaves a white glyph on the tile's grey. The brightness is what puts
 * the threshold just below white, so it depends on the art staying a mid-grey glyph on white.
 */
const NOT_APPROVED_ART_CLASS =
  '[object-fit:contain] [filter:invert(1)_brightness(3.5)_contrast(12)] [mix-blend-mode:screen]';

interface AttachmentAssetThumbnailProps {
  assetId: number;
  alt: string;
  /** Image classes owning how the art fills the tile, plus any recoloring of what the API returns. */
  imgClassName: string;
}

/**
 * Renders what the thumbnails API returns for the asset across the whole preview tile.
 *
 * Parent owns size/aspect-ratio. Thumbnail2d's default paddingTop hack is bypassed via
 * position:static so the image can fill this box (same pattern as ListingItem).
 */
const AttachmentAssetThumbnail: FunctionComponent<AttachmentAssetThumbnailProps> = ({
  assetId,
  alt,
  imgClassName,
}) => (
  <Thumbnail2d
    targetId={assetId}
    type={ThumbnailTypes.assetThumbnail}
    alt={alt}
    returnPolicy={ReturnPolicy.PlaceHolder}
    includeBackground={false}
    size={ATTACHMENT_THUMBNAIL_SIZE}
    containerClass='!static !padding-none width-full height-full block'
    imgClassName={`absolute inset-[0] width-full height-full block radius-medium ${imgClassName}`}
  />
);

interface CreatorPitchAttachmentPreviewProps {
  attachment: CreatorPitchAttachment;
  showErrorHighlight?: boolean;
}

const CreatorPitchAttachmentPreview: FunctionComponent<CreatorPitchAttachmentPreviewProps> = ({
  attachment,
  showErrorHighlight = false,
}) => {
  const { getAttachmentErrorText, pendingModerationLabel, previewAlt, uploadingLabel } =
    useCreatorPitchAttachmentLabels();
  const errorLabel = getAttachmentErrorText(attachment);

  if (attachment.status === CreatorPitchAttachmentStatus.Uploading) {
    return (
      <div className='flex items-center justify-center width-[190px] aspect-16-9 radius-medium shrink-0 bg-surface-200'>
        <ProgressCircle size='Small' variant='Indeterminate' ariaLabel={uploadingLabel} />
      </div>
    );
  }

  if (attachment.status === CreatorPitchAttachmentStatus.PendingModeration) {
    return (
      <div
        className='flex items-center justify-center width-[190px] aspect-16-9 radius-medium shrink-0 bg-surface-200'
        data-testid='creator-pitch-attachment-pending-preview'>
        <VisuallyHidden>{pendingModerationLabel}</VisuallyHidden>
        <Icon name='icon-regular-clock' size='Medium' className='content-emphasis' aria-hidden />
      </div>
    );
  }

  if (attachment.status === CreatorPitchAttachmentStatus.Error) {
    const isModerated = attachment.errorType === CreatorPitchAttachmentErrorType.Moderated;
    // IPH resolves not-approved art through the contextual batch URL. Creators load it through
    // Thumbnail2d. Without either, a moderated attachment that never reached an asset falls back
    // to the error icon.
    const moderatedImageUrl = isModerated ? attachment.imageUrl : undefined;
    const moderatedAssetId =
      isModerated && moderatedImageUrl == null ? attachment.assetId : undefined;
    const hasModeratedArt = moderatedImageUrl != null || moderatedAssetId != null;
    let errorPreviewTestId = 'creator-pitch-attachment-error-preview';
    if (showErrorHighlight) {
      errorPreviewTestId = 'creator-pitch-attachment-error-highlighted';
    } else if (isModerated) {
      errorPreviewTestId = 'creator-pitch-attachment-moderated-preview';
    }

    // The recolored art is screened against the tile, so the tile paints the grey plate it lands
    // on and isolates the blend from everything behind the preview.
    const moderatedTileClass =
      'relative clip [isolation:isolate] bg-[var(--color-extended-gray-700)]';

    let moderatedArt = (
      <>
        <VisuallyHidden>{errorLabel}</VisuallyHidden>
        <Icon
          name='icon-regular-triangle-exclamation'
          size='Medium'
          className='content-emphasis'
          aria-hidden
        />
      </>
    );
    if (moderatedImageUrl != null) {
      moderatedArt = (
        <img
          src={moderatedImageUrl}
          alt={errorLabel}
          className={`absolute inset-[0] width-full height-full block radius-medium ${NOT_APPROVED_ART_CLASS}`}
        />
      );
    } else if (moderatedAssetId != null) {
      moderatedArt = (
        <AttachmentAssetThumbnail
          assetId={moderatedAssetId}
          alt={errorLabel}
          imgClassName={NOT_APPROVED_ART_CLASS}
        />
      );
    }

    return (
      <div
        className={`flex items-center justify-center width-[190px] aspect-16-9 radius-medium shrink-0 ${hasModeratedArt ? moderatedTileClass : 'bg-surface-200'} ${showErrorHighlight ? 'stroke-standard stroke-system-alert' : ''}`}
        data-testid={errorPreviewTestId}>
        {moderatedArt}
      </div>
    );
  }

  if (attachment.status === CreatorPitchAttachmentStatus.Ready && attachment.imageUrl != null) {
    return (
      <div className='relative width-[190px] aspect-16-9 radius-medium clip shrink-0 bg-surface-200'>
        <img
          src={attachment.imageUrl}
          alt={previewAlt}
          className='absolute inset-[0] width-full height-full [object-fit:cover] block radius-medium'
        />
      </div>
    );
  }

  if (attachment.status === CreatorPitchAttachmentStatus.Ready && attachment.assetId != null) {
    return (
      <div className='relative width-[190px] aspect-16-9 radius-medium clip shrink-0 bg-surface-200'>
        <AttachmentAssetThumbnail
          assetId={attachment.assetId}
          alt={previewAlt}
          imgClassName='[object-fit:cover]'
        />
      </div>
    );
  }

  return (
    <div className='flex items-center gap-small width-[190px] height-100 shrink-0'>
      <Icon name='icon-regular-file-box' size='Medium' />
      <span className='text-body-medium content-muted text-truncate-end text-no-wrap'>
        {attachment.fileName}
      </span>
    </div>
  );
};

export default CreatorPitchAttachmentPreview;
