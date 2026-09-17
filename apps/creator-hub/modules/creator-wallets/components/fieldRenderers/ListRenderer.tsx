/**
 * List Renderer
 * Recursive container renderer using Foundation UI List
 */

import { List } from '@rbx/foundation-ui';
import type { ListField, FormField } from '../../types/formSchema';

interface ListRendererProps {
  field: ListField;
  renderField: (field: FormField, path: string) => React.ReactNode;
  path: string;
}

const ListRenderer = ({ field, renderField, path }: ListRendererProps) => {
  return (
    <List>{field.children.map((child, index) => renderField(child, `${path}.${index}`))}</List>
  );
};

export default ListRenderer;
