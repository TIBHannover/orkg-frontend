import { toast } from '@heroui/react';
import { useCallback } from 'react';
import { useSWRConfig } from 'swr';

import { collectPendingEntities, type EntityIdMap } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import {
    createPendingEntities,
    describeEntityFailure,
    getSaveErrorMessage,
    pendingEntityProblem,
    persistDraft,
    refreshTemplateLists,
} from '@/components/Templates/TemplateEditor/helpers/persistDrafts';
import { selectionForIssue } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import { SYSTEM_TEMPLATE_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import { getTemplateLabel, isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { targetClassTakenMessage } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import { getTemplates, templatesUrl } from '@/services/backend/templates';

export type SaveResult = {
    ok: boolean;
    savedIds: string[];
    failedIds: string[];
    /** Temporary id → backend id for templates created by this save. */
    idMap: Record<string, string>;
    /** Temporary id → backend id for the pending classes and predicates created by this save. */
    entityIdMap: EntityIdMap;
};

/** The result of a save that stored nothing. */
export const emptySaveResult = (ok: boolean, failedIds: string[] = []): SaveResult => ({ ok, savedIds: [], failedIds, idMap: {}, entityIdMap: {} });

const CREATED_NOT_RELOADED_MESSAGE = 'The template was created, but could not be loaded again. Save once more to finish.';

/**
 * Saves dirty drafts: stops at the blocking problems the editor already shows (the same issues the
 * inspector lists, including a class claimed by two drafts on the canvas), checks that no saved
 * template already targets the same class, creates the pending classes and predicates the drafts
 * point at and swaps their ids into every draft (`entities/resolve`, not undoable), then creates new
 * templates and updates existing ones in parallel and re-syncs each saved template from the backend.
 * A draft still pointing at an entity that could not be created is not sent. Failed drafts stay
 * dirty with their error attached.
 */
const useSaveTemplates = () => {
    const store = useEditorStore();
    const { dispatch, select } = useEditorDispatch();
    const isSaving = useEditorSelector(({ state }) => state.ui.savingIds.length > 0);
    const dirtyIds = useEditorSelector(({ derived }) => derived.dirtyIds);
    const { mutate } = useSWRConfig();

    const save = useCallback(async (): Promise<SaveResult> => {
        const { state: current, derived } = store.getSnapshot();
        // one save at a time: a second one would send the same new drafts again
        if (current.ui.savingIds.length > 0) {
            return emptySaveResult(false);
        }
        const targets = derived.dirtyIds.filter((id) => current.templates[id]);
        if (targets.length === 0) {
            return emptySaveResult(true);
        }
        // system templates are only saved by curators (the same rule the editing UI enforces)
        const locked = targets.filter((id) => derived.lockedIds.includes(id));
        if (locked.length > 0) {
            toast.danger(`${getTemplateLabel(current.templates[locked[0]])}: ${SYSTEM_TEMPLATE_MESSAGE}`);
            return emptySaveResult(false, targets);
        }

        const errors = targets.flatMap((id) => derived.issuesByTemplate[id] ?? []).filter((issue) => issue.level === 'error');
        if (errors.length > 0) {
            toast.danger(errors[0].message);
            select(selectionForIssue(errors[0]));
            return emptySaveResult(false, targets);
        }

        dispatch({ type: 'ui/setSaving', ids: targets });
        try {
            targets.forEach((id) => dispatch({ type: 'ui/setSaveError', id, message: null }));

            // a class can only be described by one template; a class created by this save has none yet
            const conflicts = (
                await Promise.all(
                    targets.map(async (id) => {
                        const classId = current.templates[id].targetClass?.id;
                        if (!classId || isTemporaryId(classId)) {
                            return null;
                        }
                        try {
                            const page = await getTemplates({ targetClass: classId, size: 1 });
                            const other = page.content.find((template) => template.id !== id);
                            return other ? id : null;
                        } catch {
                            return null;
                        }
                    }),
                )
            ).filter((id): id is string => !!id);
            if (conflicts.length > 0) {
                const messageFor = (id: string) => targetClassTakenMessage(current.templates[id].targetClass?.label);
                conflicts.forEach((id) => dispatch({ type: 'ui/setSaveError', id, message: messageFor(id) }));
                select({ kind: 'template', id: conflicts[0] });
                return emptySaveResult(false, targets);
            }

            const entities = collectPendingEntities(targets.map((id) => current.templates[id]));
            const { idMap: entityIdMap, failures: entityFailures, warnings } = await createPendingEntities(entities);
            if (Object.keys(entityIdMap).length > 0) {
                dispatch({ type: 'entities/resolve', idMap: entityIdMap });
            }
            warnings.forEach((warning) => toast.warning(warning));

            // the drafts as they are now, with the created entities' ids swapped in
            const resolved = store.getSnapshot().state.templates;
            const blocked = new Map<string, string>();
            targets.forEach((id) => {
                const problem = pendingEntityProblem(resolved[id], entityFailures);
                if (problem) {
                    blocked.set(id, problem);
                }
            });
            const ready = targets.filter((id) => !blocked.has(id));

            const results = await Promise.allSettled(ready.map((id) => persistDraft(resolved[id])));

            const savedIds: string[] = [];
            const failedIds: string[] = [];
            const idMap: Record<string, string> = {};
            blocked.forEach((message, id) => {
                failedIds.push(id);
                dispatch({ type: 'ui/setSaveError', id, message });
            });
            await Promise.all(
                results.map(async (result, index) => {
                    const previousId = ready[index];
                    if (result.status === 'fulfilled') {
                        const { id, saved } = result.value;
                        idMap[previousId] = id;
                        dispatch({ type: 'template/markSaved', id, previousId, saved });
                        if (saved) {
                            savedIds.push(id);
                            await mutate([id, templatesUrl, 'getTemplate'], saved, { revalidate: false });
                        } else {
                            failedIds.push(id);
                            dispatch({ type: 'ui/setSaveError', id, message: CREATED_NOT_RELOADED_MESSAGE });
                        }
                    } else {
                        console.error(result.reason);
                        failedIds.push(previousId);
                        dispatch({ type: 'ui/setSaveError', id: previousId, message: await getSaveErrorMessage(result.reason) });
                    }
                }),
            );

            if (savedIds.length > 0) {
                refreshTemplateLists(mutate);
            }

            if (failedIds.length === 0) {
                toast.success(savedIds.length === 1 ? 'Template saved successfully' : `${savedIds.length} templates saved successfully`);
            } else {
                const latest = store.getSnapshot().state.templates;
                const failedLabels = failedIds.map((id) => getTemplateLabel(latest[id] ?? resolved[id])).join(', ');
                const summary =
                    savedIds.length > 0 ? `Saved ${savedIds.length}, but could not save: ${failedLabels}` : `Could not save: ${failedLabels}`;
                toast.danger(entityFailures.length > 0 ? `${summary}. ${describeEntityFailure(entityFailures[0])}` : summary);
                select({ kind: 'template', id: failedIds[0] });
            }

            return { ok: failedIds.length === 0, savedIds, failedIds, idMap, entityIdMap };
        } finally {
            // whatever happens, the editor must not stay frozen in "saving"
            dispatch({ type: 'ui/setSaving', ids: [] });
        }
    }, [store, dispatch, select, mutate]);

    return { save, isSaving, dirtyIds };
};

export default useSaveTemplates;
