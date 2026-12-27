import { useTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import ThumbnailImageUploader from '@modules/miscellaneous/components/uploaders/components/ThumbnailImageUploader';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ImageDimension } from '../../../constants/CreateSubscriptionRegisterConstants';

type TCreateSubscriptionImageUploaderProps = {
  onChange: (file: File | null) => void;
};

function CreateSubscriptionImageUploader({ onChange }: TCreateSubscriptionImageUploaderProps) {
  const { translateWithNamespace } = useTranslation();
  const uploadImageLabel = translateWithNamespace(
    TranslationNamespace.Controls,
    'Action.UploadImage',
  );

  return (
    <Grid container item direction='row'>
      <ThumbnailImageUploader
        onChange={onChange}
        uploadText={uploadImageLabel}
        changeText={uploadImageLabel}
        uploadAriaLabel={uploadImageLabel}
        changeAriaLabel={uploadImageLabel}
        imageType={['jpg', 'png', 'bmp']}
        imageDimensionWidth={ImageDimension}
        imageDimensionHeight={ImageDimension}
      />
    </Grid>
  );
}

export default CreateSubscriptionImageUploader;
