import { cache } from 'react';

import { getAboutPage } from '@/services/cms';
import resolveDocumentId from '@/services/cms/resolveDocumentId';
import { AboutPage } from '@/services/cms/types';

export const loadAboutPage = cache(async (id: string): Promise<AboutPage | null> => {
    try {
        const documentId = await resolveDocumentId('about-pages', id);
        if (!documentId) {
            return null;
        }
        const response = await getAboutPage(documentId);
        return response.data ?? null;
    } catch (e) {
        console.error(e);
        return null;
    }
});
