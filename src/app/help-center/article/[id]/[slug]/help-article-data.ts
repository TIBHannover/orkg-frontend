import { cache } from 'react';

import { getHelpArticle } from '@/services/cms';
import resolveDocumentId from '@/services/cms/resolveDocumentId';
import { HelpArticle } from '@/services/cms/types';

export const loadHelpArticle = cache(async (id: string): Promise<HelpArticle | null> => {
    try {
        const documentId = await resolveDocumentId('help-articles', id);
        if (!documentId) {
            return null;
        }
        const response = await getHelpArticle(documentId);
        return response.data ?? null;
    } catch (e) {
        console.error(e);
        return null;
    }
});
