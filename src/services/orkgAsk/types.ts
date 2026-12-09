import { Document } from '@orkg/orkg-ask-ts-client';

export type RelatedPaper = Document & {
    /** Number of seed papers for which this paper was recommended */
    occurrences: number;
};
