import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { importDrafts } from '@/components/Templates/Shacl/helpers/importDrafts';
import { savedTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { collectPendingEntities, createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { createEmptyPropertyShapeDraft, createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { classesUrl } from '@/services/backend/classes';
import { predicatesUrl } from '@/services/backend/predicates';
import { templatesUrl } from '@/services/backend/templates';
import server from '@/services/mocks/server';

type Write = { what: 'class' | 'predicate' | 'template'; body: Record<string, unknown> };

const problem = (detail: string) =>
    HttpResponse.json(
        { type: 'orkg:problem:invalid', title: 'Bad Request', status: 400, detail, errors: [] },
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
    );

/** A backend that records every write in order and refuses the ones whose label is listed. */
const backend = (refused: string[] = []) => {
    const writes: Write[] = [];
    const created = (what: Write['what'], url: string, prefix: string) =>
        http.post(url, async ({ request }) => {
            const body = (await request.json()) as Record<string, unknown>;
            if (refused.includes(body.label as string)) {
                return problem(`"${body.label}" is refused`);
            }
            writes.push({ what, body });
            const id = `${prefix}${writes.filter((write) => write.what === what).length}`;
            return new HttpResponse(null, { status: 201, headers: { Location: `${url}/${id}` } });
        });
    server.use(
        created('class', classesUrl, 'C10'),
        created('predicate', predicatesUrl, 'P10'),
        created('template', templatesUrl, 'R10'),
        http.get(`${templatesUrl}/:id`, ({ params }) => HttpResponse.json(savedTemplate(params.id as string, `Template ${params.id}`, 'C101'))),
    );
    return writes;
};

/** Two drafts as an import hands them over: a class and a property that both are the first to use. */
const sharedDrafts = (): [TemplateDraft, TemplateDraft] => {
    const quantity = createPendingRef('class', { label: 'Quantity', uri: 'http://example.org/Quantity' });
    const weight = createPendingRef('predicate', { label: 'weight' });
    const sample: TemplateDraft = {
        ...createEmptyTemplateDraft({ label: 'Sample', targetClass: { id: 'C1', label: 'Sample' } }),
        hasLabelFormat: true,
        formattedLabel: `{${weight.id}}`,
        properties: [createEmptyPropertyShapeDraft({ path: weight, range: { kind: 'class', class: quantity } })],
    };
    const quantityTemplate: TemplateDraft = {
        ...createEmptyTemplateDraft({ label: 'Quantity', targetClass: quantity }),
        properties: [createEmptyPropertyShapeDraft({ path: weight })],
    };
    return [sample, quantityTemplate];
};

describe('importDrafts', () => {
    it('creates what the drafts are the first to use once, then the templates that point at it', async () => {
        const writes = backend();
        const [sample, quantity] = sharedDrafts();

        const run = await importDrafts([sample, quantity]);

        expect(writes.slice(0, 2)).toEqual([
            { what: 'class', body: { label: 'Quantity', uri: 'http://example.org/Quantity' } },
            { what: 'predicate', body: { label: 'weight' } },
        ]);
        const templates = writes.slice(2).map((write) => write.body);
        expect(templates).toHaveLength(2);
        expect(templates.find((body) => body.label === 'Sample')).toMatchObject({
            target_class: 'C1',
            formatted_label: '{P101}',
            properties: [{ path: 'P101', class: 'C101' }],
        });
        expect(templates.find((body) => body.label === 'Quantity')).toMatchObject({ target_class: 'C101', properties: [{ path: 'P101' }] });

        expect(run.errors).toEqual({});
        expect(Object.keys(run.imported).sort()).toEqual([sample.id, quantity.id].sort());
        expect(run.imported[sample.id].saved?.id).toBe(run.imported[sample.id].id);
        // the drafts come back under their own ids, with nothing left to create
        expect(run.drafts.map((draft) => draft.id)).toEqual([sample.id, quantity.id]);
        expect(collectPendingEntities(run.drafts)).toEqual([]);
    });

    it('imports the drafts it can when one is refused, and a retry creates nothing twice', async () => {
        const writes = backend(['Sample']);
        const [sample, quantity] = sharedDrafts();

        const first = await importDrafts([sample, quantity]);

        expect(Object.keys(first.imported)).toEqual([quantity.id]);
        expect(first.errors).toEqual({ [sample.id]: '"Sample" is refused' });

        expect(writes.map((write) => write.what)).toEqual(['class', 'predicate', 'template']);

        const retryWrites = backend();
        const second = await importDrafts(first.drafts.filter((draft) => !first.imported[draft.id]));

        expect(Object.keys(second.imported)).toEqual([sample.id]);
        expect(second.errors).toEqual({});
        // the class and the property of the first attempt are used, not created again
        expect(retryWrites.map((write) => write.what)).toEqual(['template']);
        expect(retryWrites[0].body).toMatchObject({ label: 'Sample', properties: [{ path: 'P101', class: 'C101' }] });
        expect(second.drafts[0].properties[0]).toMatchObject({ path: { id: 'P101' }, range: { kind: 'class', class: { id: 'C101' } } });
    });

    it('does not send a draft whose class or property could not be created', async () => {
        const writes = backend(['weight']);
        const [sample, quantity] = sharedDrafts();
        const other: TemplateDraft = {
            ...createEmptyTemplateDraft({ label: 'Other', targetClass: { id: 'C2', label: 'Other' } }),
            properties: [createEmptyPropertyShapeDraft({ path: { id: 'P1', label: 'p' } })],
        };

        const run = await importDrafts([sample, quantity, other]);

        expect(writes.filter((write) => write.what === 'template').map((write) => write.body.label)).toEqual(['Other']);
        expect(Object.keys(run.imported)).toEqual([other.id]);
        expect(run.errors).toEqual({
            [sample.id]: 'Could not create the property "weight": "weight" is refused',
            [quantity.id]: 'Could not create the property "weight": "weight" is refused',
        });
        // the class that was created is kept for the retry; the property is still to create
        expect(collectPendingEntities(run.drafts).map((entity) => entity.label)).toEqual(['weight']);
    });
});
