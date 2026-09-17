/**
 * Div Renderer
 * Recursive container renderer.
 */

import type { DivField, FormField } from '../../types/formSchema';

interface DivRendererProps {
  field: DivField;
  renderField: (field: FormField, path: string) => React.ReactNode;
  path: string;
}

const LayoutClasses: Record<DivField['layout'], string> = {
  Column: 'flex flex-col',
  Row: 'flex flex-row',
  Actions: 'flex flex-row shrink-0 gap-medium',
};

const DivRenderer = ({ field, renderField, path }: DivRendererProps) => (
  <div className={LayoutClasses[field.layout]}>
    {field.children.map((child, index) => renderField(child, `${path}.${index}`))}
  </div>
);

export default DivRenderer;
