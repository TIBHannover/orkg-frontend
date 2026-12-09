import { chunk, uniqBy } from 'lodash';
import useSWR from 'swr';

import { CLASSES, PREDICATES } from '@/constants/graphSettings';
import { getPaper } from '@/services/backend/papers';
import { getStatements } from '@/services/backend/statements';
import { askApiUrl, getRelatedPapers } from '@/services/orkgAsk';

// Max number of papers (with a DOI) that are used to find related papers
const MAX_SEED_PAPERS = 5;

const getPaperDoiOfContribution = async (contributionId: string) => {
    const statements = await getStatements({
        objectId: contributionId,
        subjectClasses: [CLASSES.PAPER],
        predicateId: PREDICATES.HAS_CONTRIBUTION,
        size: 1,
    });
    const paperId = statements[0]?.subject.id;
    if (!paperId) {
        return null;
    }
    const paper = await getPaper(paperId);
    return paper.identifiers?.doi?.[0] ?? null;
};

const getDoisOfContributions = async (contributionIds: string[]) => {
    let dois: string[] = [];
    // Contributions are fetched in batches, to stop as soon as enough DOIs are found
    for (const batch of chunk(contributionIds, MAX_SEED_PAPERS)) {
        // eslint-disable-next-line no-await-in-loop
        const batchDois = await Promise.all(batch.map((id) => getPaperDoiOfContribution(id).catch(() => null)));
        dois = uniqBy([...dois, ...batchDois.filter((doi): doi is string => !!doi)], (doi) => doi.toLowerCase());
        if (dois.length >= MAX_SEED_PAPERS) {
            break;
        }
    }
    return dois.slice(0, MAX_SEED_PAPERS);
};

const useRelatedPapers = (contributionIds: string[]) => {
    const { data, isLoading } = useSWR(
        contributionIds.length > 0 ? [contributionIds, askApiUrl, 'getRelatedPapers'] : null,
        async ([_contributionIds]) => {
            const dois = await getDoisOfContributions(_contributionIds);
            return dois.length > 0 ? getRelatedPapers({ dois }) : [];
        },
        { shouldRetryOnError: false },
    );

    return { relatedPapers: data ?? [], isLoading };
};

export default useRelatedPapers;
