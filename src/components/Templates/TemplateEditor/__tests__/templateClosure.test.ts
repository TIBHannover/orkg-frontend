import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeProperty, makeTemplate, nestedTemplate, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { loadTemplateClosure } from '@/components/Templates/TemplateEditor/helpers/templateClosure';
import { toTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { CLASSES } from '@/constants/graphSettings';
import { getTemplates } from '@/services/backend/templates';
import type { Template } from '@/services/backend/types';

vi.mock('@/services/backend/templates', () => ({ getTemplates: vi.fn() }));

type TemplatesPage = Awaited<ReturnType<typeof getTemplates>>;

/** Answers each by-class lookup with the template of that class, if there is one, and records the classes asked for. */
const serveTemplates = (byClass: Record<string, Template>) => {
    const asked: string[] = [];
    vi.mocked(getTemplates).mockImplementation(async ({ targetClass }) => {
        const classId = targetClass as string;
        asked.push(classId);
        return { content: byClass[classId] ? [byClass[classId]] : [] } as unknown as TemplatesPage;
    });
    return asked;
};

// R1 -(C2)-> R2 -(C3)-> R3
const r2 = makeTemplate({
    ...nestedTemplate,
    properties: [...nestedTemplate.properties, makeProperty({ id: 'ps4', type: 'resource', _class: { id: 'C3', label: 'Class C3' } })],
});
const r3 = makeTemplate({ id: 'R3', label: 'Template R3', targetClass: { _class: 'class', id: 'C3', label: 'Class C3' } });

describe('loadTemplateClosure', () => {
    beforeEach(() => {
        vi.mocked(getTemplates).mockReset();
    });

    it('follows the class ranges until nothing new turns up', async () => {
        const asked = serveTemplates({ C2: r2, C3: r3 });
        const closure = await loadTemplateClosure([toTemplateDraft(rootTemplate)]);
        expect(closure.map((draft) => draft.id)).toEqual(['R1', 'R2', 'R3']);
        expect(asked).toEqual(['C2', 'C3']);
    });

    it('keeps the drafts it is given, with their unsaved edits, and does not load them again', async () => {
        const asked = serveTemplates({ C2: nestedTemplate });
        const edited = { ...toTemplateDraft(nestedTemplate), label: 'Edited, not saved' };
        const closure = await loadTemplateClosure([toTemplateDraft(rootTemplate), edited]);
        expect(closure.map((draft) => draft.label)).toEqual(['Template R1', 'Edited, not saved']);
        expect(asked).toEqual([]);
    });

    it('stops at a cycle', async () => {
        const backToRoot = makeTemplate({
            ...nestedTemplate,
            properties: [makeProperty({ id: 'ps5', type: 'resource', _class: { id: 'C1', label: 'Class C1' } })],
        });
        const asked = serveTemplates({ C2: backToRoot, C1: rootTemplate });
        const closure = await loadTemplateClosure([toTemplateDraft(rootTemplate)]);
        expect(closure.map((draft) => draft.id)).toEqual(['R1', 'R2']);
        expect(asked).toEqual(['C2']);
    });

    it('returns only the given drafts when a class has no template', async () => {
        const asked = serveTemplates({});
        const closure = await loadTemplateClosure([toTemplateDraft(rootTemplate)]);
        expect(closure.map((draft) => draft.id)).toEqual(['R1']);
        expect(asked).toEqual(['C2']);
    });

    it('never looks up "any resource" or a class that only exists in the draft', async () => {
        const asked = serveTemplates({});
        const template = makeTemplate({
            id: 'R5',
            properties: [
                makeProperty({ id: 'any', type: 'resource', _class: { id: CLASSES.RESOURCE, label: 'Resource' } }),
                makeProperty({ id: 'pending', type: 'resource', _class: { id: 'tmp-class-1', label: 'New class' } }),
            ],
        });
        await loadTemplateClosure([toTemplateDraft(template)]);
        expect(asked).toEqual([]);
    });

    it('rejects when a lookup fails, instead of returning an incomplete set', async () => {
        vi.mocked(getTemplates).mockRejectedValue(new Error('offline'));
        await expect(loadTemplateClosure([toTemplateDraft(rootTemplate)])).rejects.toThrow('offline');
    });
});
