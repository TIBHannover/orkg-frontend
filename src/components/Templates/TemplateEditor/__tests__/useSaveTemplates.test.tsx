import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { SWRConfig } from 'swr';
import { describe, expect, it } from 'vitest';

import { emptyPage, nestedTemplate, rootTemplate, savedTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import { collectPendingEntities, createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useSaveTemplates, { type SaveResult } from '@/components/Templates/TemplateEditor/hooks/useSaveTemplates';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import { classesUrl } from '@/services/backend/classes';
import { importUrl } from '@/services/backend/import';
import { literalsUrl } from '@/services/backend/literals';
import { predicatesUrl } from '@/services/backend/predicates';
import { statementsUrl } from '@/services/backend/statements';
import { templatesUrl } from '@/services/backend/templates';
import { templateR44415 } from '@/services/mocks/backend/__mocks__/Templates';
import { CapturedRequest, recordRequest } from '@/services/mocks/helpers';
import server from '@/services/mocks/server';
import SWR_CONFIG from '@/services/SWRConfig';
import { fireEvent, screen, waitFor } from '@/testUtils';

const SaveProbe = () => {
    const { templates, dispatch, dirtyIds, state } = useTemplateEditor();
    const { save, isSaving } = useSaveTemplates();
    return (
        <div>
            <div data-testid="ids">{Object.keys(templates).sort().join(',')}</div>
            <div data-testid="dirty">{dirtyIds.sort().join(',')}</div>
            <div data-testid="saving">{String(isSaving)}</div>
            <div data-testid="errors">{JSON.stringify(state.ui.saveErrors)}</div>
            <div data-testid="label">{templates.R1?.label}</div>
            <button type="button" onClick={() => dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Renamed' } })}>
                rename
            </button>
            <button
                type="button"
                onClick={() => {
                    const draft = createEmptyTemplateDraft({ label: 'Nested', targetClass: { id: 'C9', label: 'C9' } });
                    dispatch({ type: 'template/createNew', draft });
                    dispatch({ type: 'property/add', templateId: draft.id, key: 'k', path: { id: 'P1', label: 'p' } });
                }}
            >
                create
            </button>
            <button type="button" onClick={() => save()}>
                save
            </button>
        </div>
    );
};

const PendingProbe = () => {
    const { templates, dispatch, dirtyIds, state } = useTemplateEditor();
    const { save } = useSaveTemplates();
    const [result, setResult] = useState<SaveResult | null>(null);
    return (
        <div>
            <div data-testid="dirty">{dirtyIds.join(',')}</div>
            <div data-testid="errors">{JSON.stringify(state.ui.saveErrors)}</div>
            <div data-testid="pending">{collectPendingEntities(Object.values(templates)).length}</div>
            <div data-testid="result">{JSON.stringify(result)}</div>
            <button
                type="button"
                onClick={() => {
                    const parent = createPendingRef('class', { label: 'Parent', description: 'The parent' });
                    const child = createPendingRef('class', { label: 'Child', parentClass: parent });
                    const predicate = createPendingRef('predicate', { label: 'has part', description: 'A part' });
                    const draft = createEmptyTemplateDraft({ label: 'Child template', targetClass: child });
                    dispatch({ type: 'template/createNew', draft });
                    dispatch({ type: 'property/add', templateId: draft.id, key: 'k', path: predicate, range: { kind: 'class', class: parent } });
                }}
            >
                create pending
            </button>
            <button type="button" onClick={async () => setResult(await save())}>
                save
            </button>
        </div>
    );
};

/** A property whose range is a class picked from an external ontology. */
const ImportProbe = () => {
    const { dispatch } = useTemplateEditor();
    const { save } = useSaveTemplates();
    const [result, setResult] = useState<SaveResult | null>(null);
    return (
        <div>
            <div data-testid="result">{JSON.stringify(result)}</div>
            <button
                type="button"
                onClick={() => {
                    const assay = createPendingRef('class', { label: 'assay', uri: 'http://purl.obolibrary.org/obo/OBI_0000070', ontology: 'OBI' });
                    dispatch({
                        type: 'property/add',
                        templateId: 'R1',
                        key: 'k',
                        path: { id: 'P1', label: 'p' },
                        range: { kind: 'class', class: assay },
                    });
                }}
            >
                pick external
            </button>
            <button type="button" onClick={async () => setResult(await save())}>
                save
            </button>
        </div>
    );
};

/** Handlers recording every write, in order; the predicate creation fails while `failPredicates.value` is set. */
const recordWrites = (failPredicates = { value: false }) => {
    const writes: { what: string; body?: unknown; id?: string }[] & { descriptions?: string[] } = [];
    writes.descriptions = [];
    let classCount = 0;
    server.use(
        http.post(literalsUrl, async ({ request }) => {
            const { label } = (await request.json()) as { label: string };
            writes.descriptions?.push(label);
            return new HttpResponse(null, { status: 201, headers: { Location: `${literalsUrl}/L${writes.descriptions?.length}` } });
        }),
        http.post(statementsUrl, () => HttpResponse.json({ id: 'S1' }, { status: 201, headers: { Location: `${statementsUrl}/S1` } })),
        http.get(templatesUrl, () => HttpResponse.json(emptyPage)),
        http.post(classesUrl, async ({ request }) => {
            classCount += 1;
            const id = `C10${classCount}`;
            writes.push({ what: 'class', body: await request.json(), id });
            return new HttpResponse(null, { status: 201, headers: { Location: `${classesUrl}/${id}` } });
        }),
        http.post(`${classesUrl}/:id/parent`, async ({ request, params }) => {
            writes.push({ what: 'parent', body: await request.json(), id: params.id as string });
            return new HttpResponse(null, { status: 201 });
        }),
        http.post(predicatesUrl, async ({ request }) => {
            if (failPredicates.value) {
                return HttpResponse.json(
                    { type: 'orkg:problem:invalid_label', title: 'Bad Request', status: 400, detail: 'Invalid label', errors: [] },
                    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
                );
            }
            writes.push({ what: 'predicate', body: await request.json(), id: 'P100' });
            return new HttpResponse(null, { status: 201, headers: { Location: `${predicatesUrl}/P100` } });
        }),
        http.post(templatesUrl, async ({ request }) => {
            writes.push({ what: 'template', body: await request.json() });
            return new HttpResponse(null, { status: 201, headers: { Location: `${templatesUrl}/R44415` } });
        }),
        http.get(`${templatesUrl}/:id`, () => HttpResponse.json(templateR44415)),
    );
    return writes;
};

const ClassLookup = () => {
    const { template, isLoading } = useTemplateForClass('C9');
    return <div data-testid="lookup">{isLoading ? 'loading' : (template?.id ?? 'none')}</div>;
};

/** A by-class lookup that the test can close and reopen, like a page the user leaves and comes back to. */
const ClassLookupToggle = () => {
    const [isShown, setIsShown] = useState(true);
    return (
        <>
            <button type="button" onClick={() => setIsShown((value) => !value)}>
                toggle lookup
            </button>
            {isShown && <ClassLookup />}
        </>
    );
};

describe('useSaveTemplates', () => {
    it('drops the cached template lookups, so a class that just got its template is looked up again', async () => {
        const created = { value: false };
        server.use(
            http.get(templatesUrl, () =>
                HttpResponse.json(
                    created.value
                        ? {
                              content: [{ ...templateR44415, target_class: { id: 'C9', label: 'C9' } }],
                              page: { total_pages: 1, total_elements: 1, size: 1, number: 0 },
                          }
                        : emptyPage,
                ),
            ),
            http.post(templatesUrl, () => {
                created.value = true;
                return new HttpResponse(null, { status: 201, headers: { Location: `${templatesUrl}/R44415` } });
            }),
            http.get(`${templatesUrl}/:id`, () => HttpResponse.json(templateR44415)),
        );
        // the app's SWR options: without them the test wrapper would revalidate on mount and hide the bug
        renderWithEditor(
            <SWRConfig value={SWR_CONFIG}>
                <SaveProbe />
                <ClassLookupToggle />
            </SWRConfig>,
            { rootId: 'R1', initialTemplates: [rootTemplate], graphResolution: 'manual' },
        );

        await waitFor(() => expect(screen.getByTestId('lookup')).toHaveTextContent('none'));
        fireEvent.click(screen.getByText('toggle lookup'));

        fireEvent.click(screen.getByText('create'));
        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('ids')).toHaveTextContent('R44415'));

        fireEvent.click(screen.getByText('toggle lookup'));
        await waitFor(() => expect(screen.getByTestId('lookup')).toHaveTextContent('R44415'));
    });

    it('creates the pending classes (parents first) and predicates before the template, with the ids they got', async () => {
        const writes = recordWrites();
        renderWithEditor(<PendingProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('create pending'));
        expect(screen.getByTestId('pending')).toHaveTextContent('3');
        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('result').textContent).toContain('"ok":true'));

        expect(writes.map((write) => write.what)).toEqual(['class', 'class', 'parent', 'predicate', 'template']);
        expect(writes[0]).toMatchObject({ body: { label: 'Parent' }, id: 'C101' });
        expect(writes[1]).toMatchObject({ body: { label: 'Child' }, id: 'C102' });
        // the parent relation of the child uses the id the parent got
        expect(writes[2]).toMatchObject({ id: 'C102', body: { parent_id: 'C101' } });
        expect(writes[3]).toMatchObject({ body: { label: 'has part' } });
        expect(writes[4].body).toMatchObject({ target_class: 'C102', properties: [{ path: 'P100', class: 'C101' }] });
        expect(writes.descriptions?.sort()).toEqual(['A part', 'The parent']);

        const result = JSON.parse(screen.getByTestId('result').textContent ?? '{}') as SaveResult;
        expect(Object.values(result.entityIdMap).sort()).toEqual(['C101', 'C102', 'P100']);
        expect(Object.keys(result.entityIdMap).every((id) => id.startsWith('tmp-'))).toBe(true);
        expect(screen.getByTestId('pending')).toHaveTextContent('0');
    });

    it('imports a class picked from an external ontology when the template is saved, not before', async () => {
        const writes = recordWrites();
        const imports: unknown[] = [];
        let templateUpdate: unknown;
        server.use(
            http.post(`${importUrl}/classes`, async ({ request }) => {
                imports.push(await request.json());
                return new HttpResponse(null, { status: 201, headers: { Location: `${classesUrl}/C_OBI` } });
            }),
            http.get(`${classesUrl}/:id`, ({ params }) => HttpResponse.json({ id: params.id, label: 'assay', _class: 'class' })),
            http.put(`${templatesUrl}/:id`, async ({ request }) => {
                templateUpdate = await request.json();
                return new HttpResponse(null, { status: 204 });
            }),
        );
        renderWithEditor(<ImportProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('pick external'));
        // picking it wrote nothing
        expect(imports).toEqual([]);

        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('result').textContent).toContain('"ok":true'));

        expect(imports).toEqual([{ ontology: 'obi', uri: 'http://purl.obolibrary.org/obo/OBI_0000070' }]);
        // imported, so not created as a class of its own
        expect(writes.filter((write) => write.what === 'class')).toEqual([]);
        expect(JSON.stringify(templateUpdate)).toContain('"class":"C_OBI"');
    });

    it('keeps the created entities after a partial failure and does not create them again on retry', async () => {
        const failPredicates = { value: true };
        const writes = recordWrites(failPredicates);
        renderWithEditor(<PendingProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('create pending'));
        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('result').textContent).toContain('"ok":false'));

        // the classes exist, the predicate does not: the template is not sent
        expect(writes.map((write) => write.what)).toEqual(['class', 'class', 'parent']);
        expect(screen.getByTestId('errors').textContent).toContain('Could not create the property \\"has part\\": Invalid label');
        expect(screen.getByTestId('dirty').textContent).toMatch(/^tmp-/);
        // only the predicate is still pending
        expect(screen.getByTestId('pending')).toHaveTextContent('1');

        failPredicates.value = false;
        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('result').textContent).toContain('"ok":true'));
        expect(writes.map((write) => write.what)).toEqual(['class', 'class', 'parent', 'predicate', 'template']);
        expect(writes.at(-1)?.body).toMatchObject({ target_class: 'C102', properties: [{ path: 'P100', class: 'C101' }] });
        const result = JSON.parse(screen.getByTestId('result').textContent ?? '{}') as SaveResult;
        expect(Object.values(result.entityIdMap)).toEqual(['P100']);
    });

    it('creates new drafts, updates dirty ones and re-keys the created template', async () => {
        const captured: CapturedRequest[] = [];
        server.use(
            http.get(templatesUrl, () => HttpResponse.json(emptyPage)),
            http.post(templatesUrl, async ({ request }) => {
                captured.push(await recordRequest(request));
                return new HttpResponse(null, { status: 201, headers: { Location: `${templatesUrl}/R44415` } });
            }),
            http.put(`${templatesUrl}/:id`, async ({ request }) => {
                captured.push(await recordRequest(request));
                return new HttpResponse(null, { status: 204 });
            }),
            http.get(`${templatesUrl}/:id`, ({ params }) =>
                HttpResponse.json(params.id === 'R1' ? savedTemplate('R1', 'Renamed', 'C1') : templateR44415),
            ),
        );
        renderWithEditor(<SaveProbe />, { rootId: 'R1', initialTemplates: [rootTemplate, nestedTemplate] });

        fireEvent.click(screen.getByText('rename'));
        fireEvent.click(screen.getByText('create'));
        await waitFor(() => expect(screen.getByTestId('dirty').textContent).toMatch(/R1,tmp-/));

        fireEvent.click(screen.getByText('save'));
        await waitFor(() => expect(screen.getByTestId('dirty')).toHaveTextContent(''));

        const post = captured.find((request) => request.method === 'POST');
        const put = captured.find((request) => request.method === 'PUT');
        expect(post?.body).toMatchObject({ label: 'Nested', target_class: 'C9', properties: [{ path: 'P1', label: 'Property shape' }] });
        expect(put?.url.pathname.endsWith('/templates/R1')).toBe(true);
        expect(put?.body).toMatchObject({ label: 'Renamed', target_class: 'C1' });
        expect(put?.body).not.toHaveProperty('observatories');

        // the temporary draft was replaced by the created template
        expect(screen.getByTestId('ids')).toHaveTextContent('R1,R2,R44415');
        expect(screen.getByTestId('label')).toHaveTextContent('Renamed');
    });

    it('keeps a failed draft dirty and records its error while saving the others', async () => {
        server.use(
            http.get(templatesUrl, () => HttpResponse.json(emptyPage)),
            http.post(templatesUrl, () =>
                HttpResponse.json(
                    { type: 'orkg:problem:invalid_label', title: 'Bad Request', status: 400, detail: 'Label too long', errors: [] },
                    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
                ),
            ),
            http.put(`${templatesUrl}/:id`, () => new HttpResponse(null, { status: 204 })),
            http.get(`${templatesUrl}/:id`, () => HttpResponse.json(savedTemplate('R1', 'Renamed', 'C1'))),
        );
        renderWithEditor(<SaveProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('rename'));
        fireEvent.click(screen.getByText('create'));
        fireEvent.click(screen.getByText('save'));

        await waitFor(() => expect(screen.getByTestId('saving')).toHaveTextContent('false'));
        await waitFor(() => expect(screen.getByTestId('errors').textContent).toContain('Label too long'));
        expect(screen.getByTestId('dirty').textContent).toMatch(/^tmp-/);
        expect(screen.getByTestId('label')).toHaveTextContent('Renamed');
    });

    it('refuses to save when another template already describes the class', async () => {
        server.use(
            http.get(templatesUrl, () =>
                HttpResponse.json({
                    content: [{ ...templateR44415, id: 'R_OTHER', target_class: { id: 'C1', label: 'Class C1' } }],
                    page: { total_pages: 1, total_elements: 1, size: 1, number: 0 },
                }),
            ),
        );
        renderWithEditor(<SaveProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('rename'));
        fireEvent.click(screen.getByText('save'));

        await waitFor(() => expect(screen.getByTestId('errors').textContent).toMatch(/The target class .*already has a template/));
        expect(screen.getByTestId('dirty')).toHaveTextContent('R1');
    });

    it('starts only one save when asked twice', async () => {
        const writes = recordWrites();
        renderWithEditor(<SaveProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('create'));
        fireEvent.click(screen.getByText('save'));
        fireEvent.click(screen.getByText('save'));

        await waitFor(() => expect(screen.getByTestId('ids')).toHaveTextContent('R44415'));
        await waitFor(() => expect(screen.getByTestId('saving')).toHaveTextContent('false'));
        expect(writes.filter((write) => write.what === 'template')).toHaveLength(1);
    });

    it('keeps a created template under its stored id when it cannot be reloaded, and updates it on the next save', async () => {
        const reload = { fails: true };
        const writes: string[] = [];
        server.use(
            http.get(templatesUrl, () => HttpResponse.json(emptyPage)),
            http.post(templatesUrl, () => {
                writes.push('POST');
                return new HttpResponse(null, { status: 201, headers: { Location: `${templatesUrl}/R44415` } });
            }),
            http.put(`${templatesUrl}/:id`, () => {
                writes.push('PUT');
                return new HttpResponse(null, { status: 204 });
            }),
            http.get(`${templatesUrl}/:id`, () => (reload.fails ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(templateR44415))),
        );
        renderWithEditor(<SaveProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });

        fireEvent.click(screen.getByText('create'));
        fireEvent.click(screen.getByText('save'));

        await waitFor(() => expect(screen.getByTestId('errors').textContent).toContain('could not be loaded again'));
        await waitFor(() => expect(screen.getByTestId('saving')).toHaveTextContent('false'));
        expect(screen.getByTestId('ids')).toHaveTextContent('R1,R44415');
        expect(screen.getByTestId('dirty')).toHaveTextContent('R44415');

        reload.fails = false;
        fireEvent.click(screen.getByText('save'));

        await waitFor(() => expect(screen.getByTestId('dirty').textContent).toBe(''));
        expect(writes).toEqual(['POST', 'PUT']);
    });
});
