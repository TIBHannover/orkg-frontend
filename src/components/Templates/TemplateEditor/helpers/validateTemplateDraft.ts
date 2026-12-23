import { parseFormattedLabel } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import { DATATYPE_CLASS_MESSAGE, isDatatypeId, isNumberRange, isStringRange } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { TemplateDraft, ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';

export type ValidationContext = {
    /** Class id → id of the template that already describes it (another draft on the canvas, or a template known from the backend). */
    classOwners?: Record<string, string>;
};

const parseNumber = (value: string): number | null => {
    if (value.trim() === '') {
        return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
};

export const targetClassTakenMessage = (classLabel: string | undefined) =>
    `The target class${classLabel ? ` "${classLabel}"` : ''} already has a template. A class can have only one, so choose another target class.`;

export const validateTemplateDraft = (draft: TemplateDraft, context: ValidationContext = {}): ValidationIssue[] => {
    const issues: ValidationIssue[] = [];
    const report = (level: ValidationIssue['level']) => (code: ValidationIssue['code'], message: string, propertyKey?: string) => {
        // a template-level issue carries no `propertyKey` at all: the issues are compared structurally
        issues.push({ code, level, templateId: draft.id, ...(propertyKey ? { propertyKey } : {}), message });
    };
    const error = report('error');
    const warning = report('warning');

    if (!draft.label.trim()) {
        error('MISSING_LABEL', 'The template needs a name');
    }
    if (!draft.targetClass?.id) {
        error('MISSING_TARGET_CLASS', 'Select a target class');
    } else if (isDatatypeId(draft.targetClass.id)) {
        error('TARGET_CLASS_IS_DATATYPE', DATATYPE_CLASS_MESSAGE);
    } else {
        const owner = context.classOwners?.[draft.targetClass.id];
        if (owner && owner !== draft.id) {
            error('CLASS_ALREADY_HAS_TEMPLATE', targetClassTakenMessage(draft.targetClass.label));
        }
    }
    if (draft.properties.length === 0) {
        error('NO_PROPERTIES', 'Add at least one property');
    }

    const seenPaths = new Map<string, number>();
    draft.properties.forEach((property) => {
        if (!property.path?.id) {
            error('MISSING_PATH', 'Select a property (predicate)', property.key);
        } else {
            seenPaths.set(property.path.id, (seenPaths.get(property.path.id) ?? 0) + 1);
        }
        if (property.minCount !== null && property.maxCount !== null && property.minCount > property.maxCount) {
            error('MIN_GT_MAX', 'The minimum occurrence is greater than the maximum', property.key);
        }
        if (isStringRange(property.range) && property.pattern) {
            try {
                new RegExp(property.pattern);
            } catch {
                error('INVALID_PATTERN', 'The pattern is not a valid regular expression', property.key);
            }
        }
        if (isNumberRange(property.range)) {
            const min = parseNumber(property.minInclusive);
            const max = parseNumber(property.maxInclusive);
            if (Number.isNaN(min) || Number.isNaN(max)) {
                error('INVALID_INCLUSIVE', 'Minimum and maximum values must be numbers', property.key);
            } else if (min !== null && max !== null && min > max) {
                error('INCLUSIVE_INVERTED', 'The minimum value is greater than the maximum', property.key);
            }
        }
    });

    draft.properties.forEach((property) => {
        if (property.path?.id && (seenPaths.get(property.path.id) ?? 0) > 1) {
            warning('DUPLICATE_PREDICATE', `The property "${property.path.label}" is used more than once`, property.key);
        }
    });

    if (draft.hasLabelFormat) {
        if (!draft.formattedLabel.trim()) {
            warning('FORMAT_EMPTY', 'The formatted label is switched on but empty, so nothing is stored');
        } else {
            const placeholders = parseFormattedLabel(draft.formattedLabel, draft.properties).flatMap((token) =>
                token.kind === 'placeholder' ? [token] : [],
            );
            if (placeholders.length === 0) {
                warning('FORMAT_NO_PLACEHOLDER', 'The formatted label uses no property, so every resource of this template gets the same label');
            }
            const unknownCount = new Set(placeholders.filter((token) => token.label === null).map((token) => token.id)).size;
            if (unknownCount > 0) {
                warning(
                    'FORMAT_UNKNOWN_PLACEHOLDER',
                    unknownCount === 1
                        ? 'The formatted label uses a property that is not part of this template'
                        : `The formatted label uses ${unknownCount} properties that are not part of this template`,
                );
            }
        }
    }

    return issues;
};

/**
 * Class id → the draft on the canvas that describes it. When two drafts claim the same class, the
 * saved template keeps it and the new draft is the one flagged; between two saved templates (or
 * two new drafts) the first keeps it.
 */
export const selectClassOwners = (templates: Record<string, TemplateDraft>): Record<string, string> => {
    const owners: Record<string, string> = {};
    Object.values(templates).forEach((draft) => {
        const classId = draft.targetClass?.id;
        if (!classId) {
            return;
        }
        const current = owners[classId];
        if (!current || (templates[current].isNew && !draft.isNew)) {
            owners[classId] = draft.id;
        }
    });
    return owners;
};

/** Validates every draft on the canvas, also against each other: a class can only be described by one of them. */
export const validateAll = (templates: Record<string, TemplateDraft>): ValidationIssue[] => {
    const classOwners = selectClassOwners(templates);
    return Object.values(templates).flatMap((draft) => validateTemplateDraft(draft, { classOwners }));
};

export const hasErrors = (issues: ValidationIssue[]) => issues.some((issue) => issue.level === 'error');
