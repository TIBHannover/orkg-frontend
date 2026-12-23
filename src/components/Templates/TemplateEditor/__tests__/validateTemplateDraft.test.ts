import { describe, expect, it } from 'vitest';

import { makeState } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { createEmptyPropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { hasErrors, validateAll, validateTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import { CLASSES } from '@/constants/graphSettings';

const codes = (draft: TemplateDraft, context?: Parameters<typeof validateTemplateDraft>[1]) =>
    validateTemplateDraft(draft, context)
        .map((issue) => issue.code)
        .sort();

describe('validateTemplateDraft', () => {
    it('accepts a complete draft', () => {
        const draft = makeState().templates.R1;
        expect(validateTemplateDraft(draft)).toEqual([]);
    });

    it('accepts pending classes and predicates, and still reports a missing name', () => {
        const base = makeState().templates.R1;
        const pendingClass = createPendingRef('class', { label: 'New class' });
        const draft: TemplateDraft = {
            ...base,
            targetClass: pendingClass,
            properties: [
                createEmptyPropertyShapeDraft({
                    key: 'a',
                    path: createPendingRef('predicate', { label: 'new property' }),
                    range: { kind: 'class', class: pendingClass },
                }),
            ],
        };
        expect(validateTemplateDraft(draft)).toEqual([]);
        expect(codes({ ...draft, label: '' })).toEqual(['MISSING_LABEL']);
        // two drafts describing the same new class still conflict on the canvas
        const other = { ...draft, id: 'tmp-other', isNew: true };
        expect(validateAll({ [draft.id]: draft, [other.id]: other }).map((issue) => issue.code)).toEqual(['CLASS_ALREADY_HAS_TEMPLATE']);
    });

    it('reports missing label, target class and properties', () => {
        const draft = { ...makeState().templates.R1, label: '  ', targetClass: null, properties: [] };
        expect(codes(draft)).toEqual(['MISSING_LABEL', 'MISSING_TARGET_CLASS', 'NO_PROPERTIES']);
        expect(hasErrors(validateTemplateDraft(draft))).toBe(true);
    });

    it('reports property level problems against the property key', () => {
        const base = makeState().templates.R1;
        const draft: TemplateDraft = {
            ...base,
            properties: [
                createEmptyPropertyShapeDraft({ key: 'a', path: null, minCount: 3, maxCount: 1 }),
                createEmptyPropertyShapeDraft({
                    key: 'b',
                    path: { id: 'P1', label: 'p' },
                    range: { kind: 'datatype', datatype: { id: CLASSES.STRING, label: 'String' } },
                    pattern: '[unclosed',
                }),
                createEmptyPropertyShapeDraft({
                    key: 'c',
                    path: { id: 'P1', label: 'p' },
                    range: { kind: 'datatype', datatype: { id: CLASSES.DECIMAL, label: 'Decimal' } },
                    minInclusive: '5',
                    maxInclusive: '1',
                }),
                createEmptyPropertyShapeDraft({
                    key: 'd',
                    path: { id: 'P2', label: 'q' },
                    range: { kind: 'datatype', datatype: { id: CLASSES.INTEGER, label: 'Integer' } },
                    minInclusive: 'abc',
                }),
            ],
        };
        const issues = validateTemplateDraft(draft);
        expect(issues.find((issue) => issue.code === 'MISSING_PATH')?.propertyKey).toBe('a');
        expect(issues.find((issue) => issue.code === 'MIN_GT_MAX')?.propertyKey).toBe('a');
        expect(issues.find((issue) => issue.code === 'INVALID_PATTERN')?.propertyKey).toBe('b');
        expect(issues.find((issue) => issue.code === 'INCLUSIVE_INVERTED')?.propertyKey).toBe('c');
        expect(issues.find((issue) => issue.code === 'INVALID_INCLUSIVE')?.propertyKey).toBe('d');
        expect(issues.filter((issue) => issue.code === 'DUPLICATE_PREDICATE').map((issue) => issue.propertyKey)).toEqual(['b', 'c']);
        expect(issues.filter((issue) => issue.code === 'DUPLICATE_PREDICATE').every((issue) => issue.level === 'warning')).toBe(true);
    });

    it('warns about unknown placeholders in the formatted label', () => {
        const draft = { ...makeState().templates.R1, hasLabelFormat: true, formattedLabel: '{Pps1} and {P404}' };
        const issues = validateTemplateDraft(draft);
        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({ code: 'FORMAT_UNKNOWN_PLACEHOLDER', level: 'warning' });
        // the user never has to read a predicate id
        expect(issues[0].message).not.toContain('P404');
        expect(hasErrors(issues)).toBe(false);
    });

    it('warns when the formatted label is switched on but empty, has no placeholder, or repeats an unknown one', () => {
        const base = makeState().templates.R1;
        expect(codes({ ...base, hasLabelFormat: true, formattedLabel: '  ' })).toEqual(['FORMAT_EMPTY']);
        expect(codes({ ...base, hasLabelFormat: true, formattedLabel: 'Result' })).toEqual(['FORMAT_NO_PLACEHOLDER']);
        expect(codes({ ...base, hasLabelFormat: true, formattedLabel: '{Pps1} {P404} {P404}' })).toEqual(['FORMAT_UNKNOWN_PLACEHOLDER']);
        // switched off, the format is not stored and nothing is checked
        expect(codes({ ...base, hasLabelFormat: false, formattedLabel: '' })).toEqual([]);
    });

    it('flags a class that already has another template', () => {
        const draft = makeState().templates.R1;
        expect(codes(draft, { classOwners: { C1: 'R1' } })).toEqual([]);
        expect(codes(draft, { classOwners: { C1: 'R99' } })).toEqual(['CLASS_ALREADY_HAS_TEMPLATE']);
    });

    it('refuses a literal datatype as the target class', () => {
        const draft = { ...makeState().templates.R1, targetClass: { id: CLASSES.G_DAY, label: 'Gregorian day' } };
        expect(codes(draft)).toEqual(['TARGET_CLASS_IS_DATATYPE']);
        expect(hasErrors(validateTemplateDraft(draft))).toBe(true);
    });

    it('lets the drafts on the canvas claim a class only once, the saved template winning over a new draft', () => {
        const { templates } = makeState();
        const clash = { ...templates.R1, id: 'tmp-1', isNew: true, label: 'Copy' };
        const issues = validateAll({ 'tmp-1': clash, ...templates });
        expect(issues.map((issue) => [issue.templateId, issue.code])).toEqual([['tmp-1', 'CLASS_ALREADY_HAS_TEMPLATE']]);
        expect(validateAll(templates)).toEqual([]);
    });
});
