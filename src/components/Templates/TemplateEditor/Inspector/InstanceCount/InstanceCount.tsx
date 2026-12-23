import pluralize from 'pluralize';
import { FC } from 'react';

import useCountInstances from '@/components/Class/hooks/useCountInstances';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';

type InstanceCountProps = {
    templateId: string;
};

/** How many resources the template's target class has; nothing while there is no class to count. */
const InstanceCount: FC<InstanceCountProps> = ({ templateId }) => {
    const { draft } = useTemplateDraft(templateId);
    // a stored template can be given a class that is only created on Save: nothing to count yet, and asking would fail
    const targetClass = draft?.targetClass;
    const countedClassId = draft && !draft.isNew && targetClass && !isTemporaryId(targetClass.id) ? targetClass.id : undefined;
    const { countInstances, isLoading, error } = useCountInstances(countedClassId);

    if (!countedClassId || isLoading || error) {
        return null;
    }

    return (
        <span
            className="shrink-0 text-sm text-muted"
            title={`${pluralize('Resource', countInstances)} of the class ${targetClass?.label ?? ''}, subclasses included`}
        >
            <span className="font-semibold tabular-nums text-foreground">{countInstances.toLocaleString('en-US')}</span>{' '}
            {pluralize('instance', countInstances)}
        </span>
    );
};

export default InstanceCount;
