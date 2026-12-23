import { useCallback, useMemo } from 'react';

import { MAX_CANVAS_TEMPLATES } from '@/components/Templates/TemplateEditor/helpers/constants';
import { linkedClassIds } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';

/**
 * The classes whose templates the canvas is missing: the class ranges of the expanded templates
 * that no loaded template describes. The provider's GraphResolver looks them up one by one and
 * hydrates what it finds; this hook reports how that is going.
 */
const useTemplateGraph = () => {
    // narrow slices: this hook is mounted by the toolbar and by the GraphResolver, neither of which
    // should re-render on an unrelated store change (a selection, a node position)
    const { dispatch } = useEditorStore();
    const { classLookups } = useTemplateEditorStatus();
    const templates = useEditorSelector(({ state }) => state.templates);
    const expandAll = useEditorSelector(({ state }) => state.ui.expandAll);
    const expandedIds = useEditorSelector(({ state }) => state.ui.expandedIds);
    const collapsedClassIds = useEditorSelector(({ state }) => state.ui.collapsedClassIds);

    const templateByClass = useEditorSelector(({ derived }) => derived.templateByClass);

    const pendingClassIds = useMemo(() => {
        if (Object.keys(templates).length >= MAX_CANVAS_TEMPLATES) {
            return [];
        }
        const expanded = expandAll ? Object.keys(templates) : expandedIds;
        const ids = expanded
            .flatMap((id) => (templates[id] ? linkedClassIds(templates[id]) : []))
            .filter(
                (classId) =>
                    // a class created on Save has no template in the backend
                    !isTemporaryId(classId) &&
                    !templateByClass.has(classId) &&
                    // a class the user collapsed only comes back when asked for explicitly
                    !collapsedClassIds.includes(classId),
            );
        return [...new Set(ids)].sort();
    }, [templates, templateByClass, expandAll, expandedIds, collapsedClassIds]);

    /** Pending classes that turned out to have no template. */
    const unresolvedClassIds = useMemo(() => pendingClassIds.filter((classId) => classLookups[classId] === 'none'), [pendingClassIds, classLookups]);
    const setExpandAll = useCallback((value: boolean) => dispatch({ type: 'ui/expandAll', value }), [dispatch]);

    return {
        isResolving: pendingClassIds.some((classId) => classLookups[classId] === 'loading'),
        unresolvedClassIds,
        pendingClassIds,
        expandAll,
        setExpandAll,
    };
};

export default useTemplateGraph;
