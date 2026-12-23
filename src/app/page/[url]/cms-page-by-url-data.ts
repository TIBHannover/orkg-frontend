import { cache } from 'react';

import { getPageByUrl } from '@/services/cms';
import { CmsPage } from '@/services/cms/types';

export const loadCmsPageByUrl = cache(async (url: string): Promise<CmsPage | null> => {
    try {
        const response = await getPageByUrl(url);
        return response.data[0] ?? null;
    } catch (e) {
        console.error(e);
        return null;
    }
});
