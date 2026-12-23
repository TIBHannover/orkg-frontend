import { useCallback } from 'react';

import type { TemplateUpdatePatch } from '@/components/Templates/TemplateEditor/helpers/actions';
import type { ActionMeta } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import { NO_ISSUES } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

/** Read and edit one template draft; defaults to the opened (root) template. Re-renders only when that draft changes. */
const useTemplateDraft = (id?: string) => {
    const { dispatch } = useEditorStore();
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const rootId = useEditorSelector(({ state }) => state.rootId);
    const templateId = id ?? rootId;
    const draft = useEditorSelector(({ state }) => state.templates[templateId]);
    const isDirty = useEditorSelector(({ derived }) => derived.dirtyIds.includes(templateId));
    const issues = useEditorSelector(({ derived }) => derived.issuesByTemplate[templateId] ?? NO_ISSUES);
    const saveError = useEditorSelector(({ state }) => state.ui.saveErrors[templateId] ?? null);
    const locked = useEditorSelector(({ derived }) => derived.lockedIds.includes(templateId));

    const update = useCallback(
        (patch: TemplateUpdatePatch, meta?: ActionMeta) => dispatch({ type: 'template/update', id: templateId, patch, meta }),
        [dispatch, templateId],
    );

    const setProvenance = useCallback(
        (observatoryId?: string | null, organizationId?: string | null) =>
            dispatch({ type: 'template/updateProvenance', id: templateId, observatoryId, organizationId }),
        [dispatch, templateId],
    );

    return {
        templateId,
        draft,
        isDirty,
        issues,
        saveError,
        /** A system template the current user may not change. */
        isLocked: locked,
        /** Edit mode is on and this template is not locked: the only condition under which it may be changed. */
        canEdit: isEditMode && !locked,
        update,
        setProvenance,
    };
};

export default useTemplateDraft;
