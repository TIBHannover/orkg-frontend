import { omit } from 'lodash';
import { FC, useCallback } from 'react';

import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import useTemplateGraph from '@/components/Templates/TemplateEditor/hooks/useTemplateGraph';
import ClassTemplateResolver from '@/components/Templates/TemplateEditor/TemplateEditorProvider/ClassTemplateResolver';
import type { ClassLookupStatus } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';

/**
 * Resolves the templates behind the class ranges of the expanded templates: one lookup per pending
 * class, and hydrates what it finds. Classes already represented on the canvas are never pending,
 * which is what makes cycles terminate. Mounted by the provider in `eager` mode and by the
 * Diagram tab in `manual` mode, so the lookups only fire while that tab is open.
 */
const GraphResolver: FC = () => {
    const { setClassLookups } = useTemplateEditorStatus();
    const { pendingClassIds } = useTemplateGraph();

    const onStatusChange = useCallback(
        (classId: string, status: ClassLookupStatus | null) =>
            setClassLookups((current) => {
                if (status === null) {
                    return classId in current ? omit(current, [classId]) : current;
                }
                return current[classId] === status ? current : { ...current, [classId]: status };
            }),
        [setClassLookups],
    );

    return pendingClassIds.map((classId) => <ClassTemplateResolver key={classId} classId={classId} onStatusChange={onStatusChange} />);
};

export default GraphResolver;
