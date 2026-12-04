import { cache } from 'react';

import { getAboutPage } from '@/services/cms';
import resolveDocumentId from '@/services/cms/resolveDocumentId';
import { HelpArticle } from '@/services/cms/types';

export const loadAboutPage = cache(async (id: string): Promise<HelpArticle | null> => {
    try {
        const documentId = await resolveDocumentId('about-pages', id);
        if (!documentId) {
            return null;
        }
        const _page = await getAboutPage(documentId);
        const raw = _page.data;
        const data: HelpArticle = Array.isArray(raw) ? raw[0] : raw;
        return data ?? null;
    } catch (e) {
        console.error(e);
        return null;
    }
});
