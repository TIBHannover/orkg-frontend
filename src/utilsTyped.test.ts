import { describe, expect, it } from 'vitest';

import { parseCiteResult } from '@/utilsTyped';

const parseAuthor = (author: { given: string; family: string; ORCID?: string }) =>
    parseCiteResult({ data: [{ id: 'entry', type: 'article-journal', title: 'Title', author: [author] }] }).paperAuthors[0];

describe('parseCiteResult', () => {
    it.each([
        ['http://orcid.org/0000-0001-9248-5444', '0000-0001-9248-5444'],
        ['https://orcid.org/0000-0002-1825-009X', '0000-0002-1825-009X'],
        ['0000-0001-9248-5444', '0000-0001-9248-5444'],
    ])('extracts the ORCID iD from %s', (ORCID, expected) => {
        expect(parseAuthor({ given: 'Jane', family: 'Doe', ORCID })).toEqual({ name: 'Jane Doe', identifiers: { orcid: [expected] } });
    });

    it.each([undefined, '', 'not-an-orcid'])('omits the identifiers when the ORCID is %s', (ORCID) => {
        expect(parseAuthor({ given: 'Jane', family: 'Doe', ORCID })).toEqual({ name: 'Jane Doe' });
    });
});
