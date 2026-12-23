import { MAX_CANVAS_TEMPLATES } from '@/components/Templates/TemplateEditor/helpers/constants';
import { linkedClassIds } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isTemporaryId, toTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { getTemplates } from '@/services/backend/templates';

/** The stored classes a template points at; classes that only exist in a draft have no template to load. */
const storedLinkedClassIds = (draft: TemplateDraft): string[] => linkedClassIds(draft).filter((classId) => !isTemporaryId(classId));

/**
 * The given drafts plus the stored template of every class they point at, followed until nothing
 * new turns up. A draft that is given wins over the stored copy, so unsaved edits are kept. A
 * failed lookup rejects: a file that silently misses a shape is worse than no file.
 */
export const loadTemplateClosure = async (drafts: TemplateDraft[]): Promise<TemplateDraft[]> => {
    const result = [...drafts];
    const describedClassIds = new Set(drafts.flatMap((draft) => (draft.targetClass ? [draft.targetClass.id] : [])));
    const lookedUpClassIds = new Set<string>();
    let frontier = drafts;

    while (frontier.length > 0 && result.length < MAX_CANVAS_TEMPLATES) {
        const classIds = [...new Set(frontier.flatMap(storedLinkedClassIds))].filter(
            (classId) => !describedClassIds.has(classId) && !lookedUpClassIds.has(classId),
        );
        classIds.forEach((classId) => lookedUpClassIds.add(classId));
        // eslint-disable-next-line no-await-in-loop -- a round follows the templates the previous one found
        const pages = await Promise.all(classIds.map((classId) => getTemplates({ targetClass: classId, size: 1 })));
        frontier = pages.flatMap((page) => (page.content[0] ? [toTemplateDraft(page.content[0])] : []));
        frontier.forEach((draft) => {
            if (draft.targetClass) {
                describedClassIds.add(draft.targetClass.id);
            }
        });
        result.push(...frontier);
    }

    return result.slice(0, MAX_CANVAS_TEMPLATES);
};
