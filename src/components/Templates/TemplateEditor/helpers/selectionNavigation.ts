import type { EditorSelection, TemplateDraft, ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';

type PropertySelection = Extract<EditorSelection, { kind: 'property' }>;

/** What an issue points at: its property when it names one, else its template. */
export const selectionForIssue = (issue: ValidationIssue): NonNullable<EditorSelection> =>
    issue.propertyKey ? { kind: 'property', templateId: issue.templateId, key: issue.propertyKey } : { kind: 'template', id: issue.templateId };

/** The selection once the drafts changed under it: a property that is gone gives way to its template, a template that is gone to nothing. */
export const settleSelection = (templates: Record<string, TemplateDraft>, selection: EditorSelection): EditorSelection => {
    if (!selection) {
        return null;
    }
    if (selection.kind === 'template') {
        return templates[selection.id] ? selection : null;
    }
    const template = templates[selection.templateId];
    if (!template) {
        return null;
    }
    return template.properties.some((property) => property.key === selection.key) ? selection : { kind: 'template', id: selection.templateId };
};

/** The property `offset` rows away from the selected one in its template, or null at either end. */
export const siblingProperty = (templates: Record<string, TemplateDraft>, selection: EditorSelection, offset: -1 | 1): PropertySelection | null => {
    if (selection?.kind !== 'property') {
        return null;
    }
    const properties = templates[selection.templateId]?.properties ?? [];
    const index = properties.findIndex((property) => property.key === selection.key);
    const sibling = index === -1 ? undefined : properties[index + offset];
    return sibling ? { kind: 'property', templateId: selection.templateId, key: sibling.key } : null;
};

/**
 * Where the keyboard goes from the selection: down a template into its first property and from one
 * property to the next, up from the first property back to its template. Null when there is nowhere to go.
 */
export const stepSelection = (templates: Record<string, TemplateDraft>, selection: EditorSelection, offset: -1 | 1): EditorSelection => {
    if (!selection) {
        return null;
    }
    if (selection.kind === 'template') {
        const [first] = templates[selection.id]?.properties ?? [];
        return offset === 1 && first ? { kind: 'property', templateId: selection.id, key: first.key } : null;
    }
    const sibling = siblingProperty(templates, selection, offset);
    if (sibling) {
        return sibling;
    }
    const isFirst = templates[selection.templateId]?.properties[0]?.key === selection.key;
    return offset === -1 && isFirst ? { kind: 'template', id: selection.templateId } : null;
};
