import { FC } from 'react';

import OverviewEntityLink from '@/components/Templates/Tabs/Overview/OverviewEntityLink/OverviewEntityLink';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import { ENTITIES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type OverviewLinkedTemplateProps = {
    templateId: string;
    property: PropertyShapeDraft;
};

/** The template describing the class a property points at: the one on the canvas, else the one the backend knows of. */
const OverviewLinkedTemplate: FC<OverviewLinkedTemplateProps> = ({ templateId, property }) => {
    const rangeClassId = property.range.kind === 'class' ? property.range.class.id : null;
    const ownerId = useEditorSelector(({ derived }) => (rangeClassId ? derived.templateByClass.get(rangeClassId) : undefined));
    const owner = useEditorSelector(({ state }) => (ownerId ? state.templates[ownerId] : undefined));
    const { template: existingTemplate } = useTemplateForClass(rangeClassId && !ownerId ? rangeClassId : null);

    if (owner && owner.id === templateId) {
        return <span className="text-muted">this template</span>;
    }
    if (owner?.isNew) {
        return (
            <span>
                {getTemplateLabel(owner)} <span className="text-muted">(not saved yet)</span>
            </span>
        );
    }
    const linked = owner ?? existingTemplate;
    if (linked) {
        return <OverviewEntityLink entity={linked} href={reverse(ROUTES.TEMPLATE, { id: linked.id })} tooltipClass={ENTITIES.RESOURCE} />;
    }
    return <span className="text-muted">—</span>;
};

export default OverviewLinkedTemplate;
