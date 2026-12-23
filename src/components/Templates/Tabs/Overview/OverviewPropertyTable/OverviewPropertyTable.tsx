import { FC, ReactNode } from 'react';

import OverviewPropertyRow from '@/components/Templates/Tabs/Overview/OverviewPropertyRow/OverviewPropertyRow';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';

type OverviewPropertyTableProps = {
    properties: PropertyShapeDraft[];
    /** The content of the "Template" column, which is left out without it: what it shows comes from the editor. */
    renderTemplate?: (property: PropertyShapeDraft) => ReactNode;
};

/** The properties of a template draft, read-only and in their order. It reads no editor state, so it also serves drafts outside the editor. */
const OverviewPropertyTable: FC<OverviewPropertyTableProps> = ({ properties, renderTemplate }) => (
    <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
            <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-4 font-semibold">Property</th>
                    <th className="py-2 pr-4 font-semibold">Type</th>
                    <th className="py-2 pr-4 font-semibold">Cardinality</th>
                    <th className="py-2 pr-4 font-semibold">Validation</th>
                    {renderTemplate && <th className="py-2 pr-4 font-semibold">Template</th>}
                    <th className="py-2 font-semibold">Description</th>
                </tr>
            </thead>
            <tbody>
                {properties.map((property) => (
                    <OverviewPropertyRow key={property.key} property={property} template={renderTemplate?.(property)} />
                ))}
            </tbody>
        </table>
    </div>
);

export default OverviewPropertyTable;
