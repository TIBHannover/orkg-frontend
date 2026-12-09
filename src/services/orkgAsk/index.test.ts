import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { CapturedRequest, recordRequest } from '@/services/mocks/helpers';
import server from '@/services/mocks/server';
import { askApiUrl, findDocumentsByDois, getRelatedPapers, MAX_RELATED_PAPERS, rankRecommendations, recommendDocuments } from '@/services/orkgAsk';

// The service strips the trailing slash from the env value, so handlers are registered without it
const baseUrl = askApiUrl?.replace(/\/+$/, '');
const exploreUrl = `${baseUrl}/index/explore`;
const recommendUrl = `${baseUrl}/index/recommend`;

type ApiDocument = { id: string; title?: string; abstract?: string; doi?: string; year?: number };

const askResponse = <T>(payload: T) => HttpResponse.json({ uuid: 'uuid', timestamp: new Date().toISOString(), payload });

/** Registers a handler for GET /index/explore that returns `items` and records every request */
const mockExplore = (items: ApiDocument[]) => {
    const captured: CapturedRequest[] = [];
    server.use(
        http.get(exploreUrl, async ({ request }) => {
            captured.push(await recordRequest(request));
            return askResponse({ items, total: items.length });
        }),
    );
    return captured;
};

/** Registers a handler for GET /index/recommend that answers per seed id and records every request */
const mockRecommend = (recommendationsBySeed: Record<string, ApiDocument[] | 'error'>) => {
    const captured: CapturedRequest[] = [];
    server.use(
        http.get(recommendUrl, async ({ request }) => {
            const capturedRequest = await recordRequest(request);
            captured.push(capturedRequest);
            const recommendations = recommendationsBySeed[capturedRequest.url.searchParams.get('document_ids') ?? ''];
            if (!recommendations || recommendations === 'error') {
                return HttpResponse.json({ detail: 'error' }, { status: 500 });
            }
            return askResponse(recommendations);
        }),
    );
    return captured;
};

const makePapers = (prefix: string, count: number): ApiDocument[] =>
    Array.from({ length: count }, (_, index) => ({ id: `${prefix}-${index}`, title: `${prefix} paper ${index}` }));

describe('rankRecommendations', () => {
    it('sorts papers by how often they are recommended, then by average position', () => {
        const result = rankRecommendations({
            recommendationLists: [
                [
                    { id: '1', title: 'Paper A' },
                    { id: '2', title: 'Paper B' },
                    { id: '3', title: 'Paper C' },
                ],
                [
                    { id: '3', title: 'Paper C' },
                    { id: '4', title: 'Paper D' },
                ],
            ],
        });
        expect(result.map((paper) => paper.id)).toEqual(['3', '1', '2', '4']);
        expect(result[0].occurrences).toBe(2);
    });

    it('merges duplicate records of the same work by DOI and by title', () => {
        const result = rankRecommendations({
            recommendationLists: [
                [
                    { id: '1', title: 'Paper A', doi: '10.1/ABC' },
                    { id: '2', title: 'Paper B: A Study' },
                ],
                [
                    { id: '5', title: 'Paper A (preprint)', doi: '10.1/abc', _abstract: 'Abstract A', year: 2020 },
                    { id: '6', title: 'paper b - a study' },
                ],
            ],
        });
        expect(result).toHaveLength(2);
        expect(result[0]).toMatchObject({ id: '1', occurrences: 2, _abstract: 'Abstract A', year: 2020 });
        expect(result[1]).toMatchObject({ id: '2', occurrences: 2 });
    });

    it('counts a paper only once per list', () => {
        const result = rankRecommendations({
            recommendationLists: [
                [
                    { id: '1', title: 'Paper A', doi: '10.1/a' },
                    { id: '2', title: 'Paper A', doi: '10.1/a' },
                ],
            ],
        });
        expect(result).toEqual([expect.objectContaining({ id: '1', occurrences: 1 })]);
    });

    it('removes excluded ids, excluded DOIs and papers without a title', () => {
        const result = rankRecommendations({
            recommendationLists: [
                [
                    { id: 'seed', title: 'Seed paper' },
                    { id: '2', title: 'Seed paper duplicate', doi: '10.1/SEED' },
                    { id: '3', title: '' },
                    { id: '4', title: 'Paper D' },
                ],
            ],
            excludeIds: ['seed'],
            excludeDois: ['10.1/seed'],
        });
        expect(result.map((paper) => paper.id)).toEqual(['4']);
    });
});

describe('findDocumentsByDois', () => {
    it('does not call the API without DOIs', async () => {
        const captured = mockExplore([]);

        expect(await findDocumentsByDois([])).toEqual([]);
        expect(captured).toHaveLength(0);
    });

    it('filters the explore endpoint by DOI and returns the found documents', async () => {
        const captured = mockExplore([{ id: 'a', doi: '10.1/a' }]);

        const result = await findDocumentsByDois(['10.1/a', '10.1/b']);

        expect(result).toEqual([{ id: 'a', doi: '10.1/a' }]);
        expect(captured).toHaveLength(1);
        const [{ url }] = captured;
        // a trailing slash in the base URL must not produce `//index/explore`
        expect(url.pathname.endsWith('/index/explore')).toBe(true);
        expect(url.pathname).not.toContain('//');
        expect(url.searchParams.get('filter')).toBe('doi IN ["10.1/a","10.1/b"]');
        expect(url.searchParams.get('fields')).toBe('id,doi');
        expect(url.searchParams.get('limit')).toBe('100');
    });
});

describe('recommendDocuments', () => {
    it('sends every document id as a separate document_ids param', async () => {
        const captured: CapturedRequest[] = [];
        server.use(
            http.get(recommendUrl, async ({ request }) => {
                captured.push(await recordRequest(request));
                return askResponse([]);
            }),
        );

        await recommendDocuments({ documentIds: ['a', 'b'], limit: 5 });

        const [{ url }] = captured;
        expect(url.pathname).not.toContain('//');
        expect(url.searchParams.getAll('document_ids')).toEqual(['a', 'b']);
        expect(url.searchParams.get('limit')).toBe('5');
        expect(url.searchParams.get('fields')).toBe('id,title,abstract,doi,year');
    });

    it('maps the abstract of the API response to `_abstract`', async () => {
        mockRecommend({ a: [{ id: '1', title: 'Paper', abstract: 'Some abstract', doi: '10.1/x', year: 2021 }] });

        const result = await recommendDocuments({ documentIds: ['a'] });

        expect(result).toEqual([expect.objectContaining({ id: '1', title: 'Paper', _abstract: 'Some abstract', doi: '10.1/x', year: 2021 })]);
    });
});

describe('getRelatedPapers', () => {
    it('requests recommendations once per DOI and removes the seed papers from the results', async () => {
        // The same paper is indexed twice under one DOI (with different casing)
        mockExplore([
            { id: 'seed-a', doi: '10.1/A' },
            { id: 'seed-a-duplicate', doi: '10.1/a' },
            { id: 'seed-b', doi: '10.1/b' },
        ]);
        const captured = mockRecommend({
            'seed-a': [
                { id: 'seed-b', title: 'Seed B' },
                { id: 'x', title: 'Paper X' },
                { id: 'y', title: 'Paper Y', doi: '10.1/A' },
            ],
            'seed-b': [
                { id: 'seed-a-duplicate', title: 'Seed A' },
                { id: 'x', title: 'Paper X' },
            ],
        });

        const result = await getRelatedPapers({ dois: ['10.1/a', '10.1/b'], limitPerPaper: 10 });

        expect(captured.map(({ url }) => url.searchParams.getAll('document_ids'))).toEqual([['seed-a'], ['seed-b']]);
        expect(captured.every(({ url }) => url.searchParams.get('limit') === '10')).toBe(true);
        // seed ids and papers with a seed DOI are excluded
        expect(result).toEqual([expect.objectContaining({ id: 'x', occurrences: 2 })]);
    });

    it(`returns at most ${MAX_RELATED_PAPERS} papers by default`, async () => {
        mockExplore([
            { id: 'seed-a', doi: '10.1/a' },
            { id: 'seed-b', doi: '10.1/b' },
        ]);
        mockRecommend({ 'seed-a': makePapers('a', 20), 'seed-b': makePapers('b', 20) });

        const result = await getRelatedPapers({ dois: ['10.1/a', '10.1/b'] });

        expect(result).toHaveLength(MAX_RELATED_PAPERS);
    });

    it('applies a custom limit', async () => {
        mockExplore([{ id: 'seed-a', doi: '10.1/a' }]);
        mockRecommend({ 'seed-a': makePapers('a', 10) });

        const result = await getRelatedPapers({ dois: ['10.1/a'], limit: 3 });

        expect(result.map((paper) => paper.id)).toEqual(['a-0', 'a-1', 'a-2']);
    });

    it('ignores seed papers whose recommendation request fails', async () => {
        mockExplore([
            { id: 'seed-a', doi: '10.1/a' },
            { id: 'seed-b', doi: '10.1/b' },
        ]);
        mockRecommend({ 'seed-a': 'error', 'seed-b': [{ id: 'x', title: 'Paper X' }] });

        const result = await getRelatedPapers({ dois: ['10.1/a', '10.1/b'] });

        expect(result).toEqual([expect.objectContaining({ id: 'x', occurrences: 1 })]);
    });

    it('returns no papers when none of the DOIs are indexed', async () => {
        mockExplore([]);
        const captured = mockRecommend({});

        expect(await getRelatedPapers({ dois: ['10.1/unknown'] })).toEqual([]);
        expect(captured).toHaveLength(0);
    });
});
