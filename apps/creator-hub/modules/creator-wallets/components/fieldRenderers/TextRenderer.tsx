import { useWalletTranslation } from '../../hooks/useWalletTranslation';
import type { TextField } from '../../types/formSchema';

interface TextRendererProps {
  field: TextField;
}

const TextClasses: Record<TextField['variant'], string> = {
  Heading: 'text-heading-small content-emphasis',
  Body: 'text-body-medium content-default',
  Label: 'text-label-medium content-emphasis',
};

const TextRenderer = ({ field }: TextRendererProps) => {
  const { translateDescriptor } = useWalletTranslation();
  const content = translateDescriptor(field.text);
  if (field.variant === 'Heading') {
    return <h4 className={TextClasses.Heading}>{content}</h4>;
  }
  return <p className={TextClasses[field.variant]}>{content}</p>;
};

export default TextRenderer;
