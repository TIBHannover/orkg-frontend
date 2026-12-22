import { Cite, type CSL } from '@citation-js/core';
import { uniqBy } from 'lodash';

import {
    isPaperReference,
    ORKG_CITATION_KEY,
} from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/generateLatexTable';
import { getPaper } from '@/services/backend/papers';
import { ComparisonTableColumn } from '@/services/backend/types';

export type PaperReference = { id: string; label: string };

type CitationMetadata = Partial<CSL>;

const ORKG_DOI = '10.1145/3360901.3364435';

const ORKG_PUBLICATION: CitationMetadata = {
    type: 'paper-conference',
    title: 'Open Research Knowledge Graph: Next Generation Infrastructure for Semantic Scholarly Knowledge',
    author: [
        { given: 'Mohamad Yaser', family: 'Jaradeh' },
        { given: 'Allard', family: 'Oelen' },
        { given: 'Kheir Eddine', family: 'Farfar' },
        { given: 'Manuel', family: 'Prinz' },
        { given: 'Jennifer', family: "D'Souza" },
        { given: 'Gábor', family: 'Kismihók' },
        { given: 'Markus', family: 'Stocker' },
        { given: 'Sören', family: 'Auer' },
    ],
    'container-title': 'Proceedings of the 10th International Conference on Knowledge Capture',
    publisher: 'ACM',
    issued: { 'date-parts': [[2019]] },
    DOI: ORKG_DOI,
};

export const getPaperReferences = (columns: ComparisonTableColumn[]): PaperReference[] =>
    uniqBy(columns.map(({ title }) => title).filter(isPaperReference), 'id').map(({ id, label }) => ({ id, label }));

// the DOI registry has the most complete record, the metadata we already hold is the fallback when it is unreachable
const createCitation = async (metadata: CitationMetadata) => {
    const registryCitation = metadata.DOI ? await Cite.async(metadata.DOI).catch(() => null) : null;
    return registryCitation?.data.length ? registryCitation : new Cite(metadata);
};

const getBibtexEntry = async (citationKey: string, metadata: CitationMetadata) => {
    const citation = await createCitation(metadata);
    citation.data[0]['citation-key'] = citationKey;
    return citation.format('bibtex').trim();
};

const getPaperMetadata = async ({ id, label }: PaperReference): Promise<CitationMetadata> => {
    const paper = await getPaper(id).catch(() => null);
    if (!paper) {
        return { title: label };
    }
    const { publishedYear } = paper.publicationInfo;
    const doi = paper.identifiers?.doi?.[0];
    return {
        title: paper.title,
        ...(paper.authors.length > 0 ? { author: paper.authors.map(({ name }) => ({ literal: name })) } : {}),
        ...(publishedYear ? { issued: { 'date-parts': [[publishedYear]] } } : {}),
        ...(doi ? { DOI: doi } : {}),
    };
};

const getBibtexReferences = async (papers: PaperReference[]) => {
    const entries = await Promise.all([
        ...papers.map(async (paper) => getBibtexEntry(paper.id, await getPaperMetadata(paper))),
        getBibtexEntry(ORKG_CITATION_KEY, ORKG_PUBLICATION),
    ]);
    return entries.join('\n\n');
};

export default getBibtexReferences;
