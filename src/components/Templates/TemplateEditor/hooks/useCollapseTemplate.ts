import { useCallback } from 'react';

import Confirm from '@/components/Confirmation/Confirmation';
import { selectCollapseIds } from '@/components/Templates/TemplateEditor/helpers/templateEditorReducer';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

/**
 * Hides a template and everything only reachable through it from the canvas. Their classes stay
 * collapsed, so the graph does not load them again until the user asks for them. Unsaved changes in
 * the templates that leave the canvas are confirmed first.
 */
const useCollapseTemplate = () => {
    const store = useEditorStore();

    const collapse = useCallback(
        async (id: string) => {
            const { state, derived } = store.getSnapshot();
            const ids = selectCollapseIds(state, id);
            if (ids.length === 0) {
                return false;
            }
            const dirty = ids.filter((candidate) => derived.dirtyIds.includes(candidate));
            if (dirty.length > 0) {
                const confirmed = await Confirm({
                    title: 'Collapse and discard changes?',
                    message: `${dirty.map((candidate) => getTemplateLabel(state.templates[candidate])).join(', ')} has unsaved changes that will be lost.`,
                    proceedLabel: 'Collapse',
                    cancelLabel: 'Keep editing',
                });
                if (!confirmed) {
                    return false;
                }
            }
            store.dispatch({ type: 'template/collapse', id });
            return true;
        },
        [store],
    );

    return { collapse };
};

export default useCollapseTemplate;
