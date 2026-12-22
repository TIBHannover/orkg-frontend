import '@citation-js/plugin-bibtex';
import '@citation-js/plugin-doi';

import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { ORKG_CITATION_KEY } from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/generateLatexTable';
import getBibtexReferences, {
    getPaperReferences,
} from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/getBibtexReferences';
import { CLASSES } from '@/constants/graphSettings';
import { papersUrl } from '@/services/backend/papers';
import { ComparisonTableColumn, ThingReference } from '@/services/backend/types';
import server from '@/services/mocks/server';

const DOI_REGISTRY = 'https://doi.org/*';

const paperResponse = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    title: 'Paper from ORKG',
    research_fields: [],
    identifiers: { doi: [] },
    publication_info: { published_month: null, published_year: 2021, published_in: null, url: null },
    authors: [{ name: 'Jane Doe', identifiers: {} }],
    contributions: [],
    organizations: [],
    observatories: [],
    extraction_method: 'UNKNOWN',
    created_at: '2020-06-03T20:21:11.980177+02:00',
    created_by: '1ce9b643-32aa-439a-8237-058342cc2b6a',
    published: false,
    verified: false,
    visibility: 'DEFAULT',
    modifiable: true,
    sdgs: [],
    mentionings: [],
    _class: 'paper',
    ...overrides,
});

const usePaper = (overrides: Record<string, unknown> = {}) =>
    server.use(http.get(`${papersUrl}/:id`, ({ params }) => HttpResponse.json(paperResponse(String(params.id), overrides))));

const useUnreachableDoiRegistry = () => server.use(http.get(DOI_REGISTRY, () => HttpResponse.error()));

const useDoiRegistry = () =>
    server.use(
        http.get(DOI_REGISTRY, ({ request }) =>
            HttpResponse.json(
                {
                    type: 'article-journal',
                    title: 'Paper from the registry',
                    author: [{ given: 'Jane', family: 'Doe' }],
                    'container-title': 'Journal of Tests',
                    issued: { 'date-parts': [[2020, 5]] },
                    DOI: decodeURIComponent(new URL(request.url).pathname.slice(1)),
                },
                { headers: { 'content-type': 'application/vnd.citationstyles.csl+json' } },
            ),
        ),
    );

describe('getBibtexReferences', () => {
    it('uses the registry record of a paper with a DOI and keys it by the paper ID', async () => {
        usePaper({ identifiers: { doi: ['10.1000/paper'] } });
        useDoiRegistry();

        const references = await getBibtexReferences([{ id: 'R1', label: 'Column title' }]);

        expect(references).toContain('@article{R1,');
        expect(references).toContain('journal = {Journal of Tests}');
        expect(references).toContain('doi = {10.1000/paper}');
    });

    it('falls back to the ORKG metadata when the registry is unreachable', async () => {
        usePaper({ identifiers: { doi: ['10.1000/paper'] } });
        useUnreachableDoiRegistry();

        const references = await getBibtexReferences([{ id: 'R1', label: 'Column title' }]);

        expect(references).toContain('@misc{R1,');
        expect(references).toContain('author = {{Jane Doe}}');
        expect(references).toContain('year = {2021}');
        expect(references).toContain('doi = {10.1000/paper}');
        expect(references).toMatch(/title = \{Paper from \{?ORKG\}?\}/);
    });

    it('does not ask the registry for a paper without a DOI', async () => {
        let registryRequests = 0;
        usePaper();
        server.use(
            http.get(DOI_REGISTRY, ({ request }) => {
                registryRequests += request.url.includes('10.1145') ? 0 : 1;
                return HttpResponse.error();
            }),
        );

        const references = await getBibtexReferences([{ id: 'R1', label: 'Column title' }]);

        expect(registryRequests).toBe(0);
        expect(references).toContain('@misc{R1,');
    });

    it('still lists a paper that cannot be fetched, using the column title', async () => {
        server.use(http.get(`${papersUrl}/:id`, () => new HttpResponse(null, { status: 404 })));
        useUnreachableDoiRegistry();

        const references = await getBibtexReferences([{ id: 'R1', label: 'Column title' }]);

        expect(references).toMatch(/@misc\{R1,\s+title = \{Column title\},\s+\}/);
    });

    it('always ends with the ORKG publication under the key the table caption cites', async () => {
        usePaper();
        useUnreachableDoiRegistry();

        const references = await getBibtexReferences([{ id: 'R1', label: 'Column title' }]);
        const entries = references.split('\n\n');

        expect(entries).toHaveLength(2);
        expect(entries[1]).toContain(`@inproceedings{${ORKG_CITATION_KEY},`);
        expect(entries[1]).toContain('doi = {10.1145/3360901.3364435}');
        expect(await getBibtexReferences([])).toContain(`@inproceedings{${ORKG_CITATION_KEY},`);
    });
});

describe('getPaperReferences', () => {
    const column = (title: ThingReference): ComparisonTableColumn => ({ title, subtitle: null, values: {} });
    const paper = (id: string): ThingReference => ({ _class: 'resource_ref', id, label: `Paper ${id}`, classes: [CLASSES.PAPER] });

    it('lists each paper once and skips columns that are not papers', () => {
        const columns = [
            column(paper('R1')),
            column(paper('R1')),
            column({ _class: 'resource_ref', id: 'R2', label: 'A dataset', classes: ['Dataset'] }),
            column({ _class: 'literal_ref', label: 'A literal', datatype: 'xsd:string' }),
            column(paper('R3')),
        ];

        expect(getPaperReferences(columns)).toEqual([
            { id: 'R1', label: 'Paper R1' },
            { id: 'R3', label: 'Paper R3' },
        ]);
    });
});
