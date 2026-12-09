import { Configuration, Document, SemanticNeuralSearchApi } from '@orkg/orkg-ask-ts-client';
import { env } from '@orkg/runtime-env';
import { uniqBy } from 'lodash';

import { RelatedPaper } from '@/services/orkgAsk/types';

export const askApiUrl = env('NEXT_PUBLIC_ORKG_ASK_API_URL');
// The client appends paths that start with a slash, so a trailing slash in the env value is removed
const searchApi = new SemanticNeuralSearchApi(new Configuration({ basePath: askApiUrl?.replace(/\/+$/, '') }));

// Max number of related papers that are returned
export const MAX_RELATED_PAPERS = 25;

const normalizeDoi = (doi?: string | null) => doi?.trim().toLowerCase() || undefined;
const normalizeTitle = (title?: string | null) =>
    title
        ?.toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim() || undefined;

export const findDocumentsByDois = async (dois: string[]) => {
    if (dois.length === 0) {
        return [];
    }
    const response = await searchApi.exploreDocumentsIndexExploreGet({
        filter: `doi IN [${dois.map((doi) => JSON.stringify(doi)).join(',')}]`,
        fields: 'id,doi',
        limit: 100,
    });
    return response.payload?.items ?? [];
};

export const recommendDocuments = async ({ documentIds, limit = 20 }: { documentIds: string[]; limit?: number }) => {
    const response = await searchApi.recommendDocumentsIndexRecommendGet({ documentIds, limit, fields: 'id,title,abstract,doi,year' });
    return response.payload ?? [];
};

/**
 * Merges the recommendation lists of multiple papers into a single list.
 * Papers that are recommended more often come first (ties are sorted by the average position in the lists).
 * Duplicates (same DOI or title) are merged and excluded papers are removed.
 */
export const rankRecommendations = ({
    recommendationLists,
    excludeIds = [],
    excludeDois = [],
}: {
    recommendationLists: Document[][];
    excludeIds?: string[];
    excludeDois?: string[];
}): RelatedPaper[] => {
    const excludedIds = new Set(excludeIds);
    const excludedDois = new Set(excludeDois.map(normalizeDoi));
    const candidates = new Map<string, { paper: Document; occurrences: number; rankSum: number }>();
    // Maps DOIs and titles to a candidate key, so duplicates are merged when either one matches
    const aliases = new Map<string, string>();

    recommendationLists.forEach((list) => {
        const seenInList = new Set<string>();
        list.forEach((paper, rank) => {
            const doi = normalizeDoi(paper.doi);
            if (!paper.title || excludedIds.has(paper.id) || (doi && excludedDois.has(doi))) {
                return;
            }
            const title = normalizeTitle(paper.title);
            const doiAlias = doi ? `doi:${doi}` : undefined;
            const titleAlias = title ? `title:${title}` : undefined;
            const key = (doiAlias && aliases.get(doiAlias)) ?? (titleAlias && aliases.get(titleAlias)) ?? doiAlias ?? titleAlias ?? paper.id;
            if (doiAlias) {
                aliases.set(doiAlias, key);
            }
            if (titleAlias) {
                aliases.set(titleAlias, key);
            }

            if (seenInList.has(key)) {
                return;
            }
            seenInList.add(key);

            const candidate = candidates.get(key);
            if (!candidate) {
                candidates.set(key, { paper, occurrences: 1, rankSum: rank });
                return;
            }
            candidate.occurrences += 1;
            candidate.rankSum += rank;
            candidate.paper = {
                ...candidate.paper,
                _abstract: candidate.paper._abstract || paper._abstract,
                doi: candidate.paper.doi || paper.doi,
                year: candidate.paper.year ?? paper.year,
            };
        });
    });

    return [...candidates.values()]
        .sort((a, b) => b.occurrences - a.occurrences || a.rankSum / a.occurrences - b.rankSum / b.occurrences)
        .map(({ paper, occurrences }) => ({ ...paper, occurrences }));
};

export const getRelatedPapers = async ({
    dois,
    limitPerPaper = 20,
    limit = MAX_RELATED_PAPERS,
}: {
    dois: string[];
    limitPerPaper?: number;
    limit?: number;
}) => {
    const documents = await findDocumentsByDois(dois);
    // The same paper can be indexed multiple times, so only one document per DOI is used
    const seedIds = uniqBy(documents, (document) => normalizeDoi(document.doi) ?? document.id).map((document) => document.id);

    // The seed papers are filtered out afterwards, because the `avoid_ids` param of the API makes requests very slow
    const results = await Promise.allSettled(seedIds.map((id) => recommendDocuments({ documentIds: [id], limit: limitPerPaper })));
    const recommendationLists = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));

    return rankRecommendations({ recommendationLists, excludeIds: documents.map((document) => document.id), excludeDois: dois }).slice(0, limit);
};
