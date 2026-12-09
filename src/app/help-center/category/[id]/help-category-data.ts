import { cache } from 'react';

import { getHelpCategory } from '@/services/cms';
import resolveDocumentId from '@/services/cms/resolveDocumentId';
import { HelpCategory } from '@/services/cms/types';

export const loadHelpCategory = cache(async (id: string): Promise<HelpCategory | null> => {
    try {
        const documentId = await resolveDocumentId('help-categories', id);
        if (!documentId) {
            return null;
        }
        const response = await getHelpCategory(documentId);
        return response.data ?? null;
    } catch (e) {
        console.error(e);
        return null;
    }
});
