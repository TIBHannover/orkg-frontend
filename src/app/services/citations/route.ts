import '@citation-js/plugin-bibtex';
import '@citation-js/plugin-csl';
import '@citation-js/plugin-doi';
import '@citation-js/plugin-bibjson';

import { Cite } from '@citation-js/core';
import type { NextRequest } from 'next/server';

import { getReview } from '@/services/backend/reviews';

export async function GET(request: NextRequest) {
    const { searchParams } = request.nextUrl;
    const id = searchParams.get('reviewId');
    const usedReferences = searchParams.get('usedReferences')?.split(',') ?? [];
    const review = await getReview(id ?? '');
    const { references } = review;

    // Parse all references to get their IDs
    const parsedCitation = await Cite.async(references);
    const allReferenceIds = parsedCitation.data.map((reference) => String(reference.id));

    // Filter to only include references that are in usedReferences
    const filteredReferenceIds = allReferenceIds.filter((_id) => usedReferences.includes(_id));

    // Get only the references that match the used IDs
    const filteredReferences = parsedCitation.data.filter((reference) => filteredReferenceIds.includes(String(reference.id)));

    // Create a new Cite instance with only the filtered references
    const filteredCitation = new Cite(filteredReferences);
    const bibliography = filteredCitation.format('bibliography', {
        format: 'html',
        style: 'apa',
        lang: 'en-US',
        prepend: (data) => `<li id="reference${data.id}">`,
        append: () => '</li>',
    });

    return Response.json({ bibliography });
}
