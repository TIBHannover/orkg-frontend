import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';

/** The template describing each class among the loaded drafts (the first one when two drafts claim a class). */
const deriveTemplateByClass = (templates: Record<string, TemplateDraft>): ReadonlyMap<string, string> => {
    const templateByClass = new Map<string, string>();
    Object.values(templates).forEach((draft) => {
        if (draft.targetClass?.id && !templateByClass.has(draft.targetClass.id)) {
            templateByClass.set(draft.targetClass.id, draft.id);
        }
    });
    return templateByClass;
};

export default deriveTemplateByClass;
