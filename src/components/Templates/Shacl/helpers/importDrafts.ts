import { collectPendingEntities, replacePendingIds } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import {
    createPendingEntities,
    getSaveErrorMessage,
    pendingEntityProblem,
    persistDraft,
    type SaveOutcome,
} from '@/components/Templates/TemplateEditor/helpers/persistDrafts';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';

type ImportRun = {
    /**
     * The drafts with the ids of the created classes and properties in place of the temporary ones,
     * under the draft ids they came with. A retry sends these, so nothing is created a second time.
     */
    drafts: TemplateDraft[];
    /** Draft id → the template it became. */
    imported: Record<string, SaveOutcome>;
    /** Draft id → why it was not stored. */
    errors: Record<string, string>;
    /** Classes and properties that were created without all of their details. */
    warnings: string[];
};

/**
 * Stores new drafts the way the editor's save does: the classes and properties they are the first
 * to use are created once, then every draft that has all of its own is created. One draft failing
 * does not stop the others.
 */
export const importDrafts = async (drafts: TemplateDraft[]): Promise<ImportRun> => {
    const { idMap, failures, warnings } = await createPendingEntities(collectPendingEntities(drafts));
    const resolved = drafts.map((draft) => replacePendingIds(draft, idMap));
    const imported: ImportRun['imported'] = {};
    const errors: ImportRun['errors'] = {};

    await Promise.all(
        resolved.map(async (draft) => {
            const problem = pendingEntityProblem(draft, failures);
            if (problem) {
                errors[draft.id] = problem;
                return;
            }
            try {
                imported[draft.id] = await persistDraft(draft);
            } catch (error) {
                console.error(error);
                errors[draft.id] = await getSaveErrorMessage(error);
            }
        }),
    );

    return { drafts: resolved, imported, errors, warnings };
};
