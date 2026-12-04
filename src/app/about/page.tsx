import { notFound, redirect } from 'next/navigation';

import NotFound from '@/app/not-found';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { getAboutPages } from '@/services/cms';
import { CmsResponsePaginated, HelpArticle } from '@/services/cms/types';
import { slugify } from '@/utilsTyped';

const About = async () => {
    let pages: CmsResponsePaginated<HelpArticle> | void;
    try {
        pages = await getAboutPages();
    } catch {
        return notFound();
    }
    const documentId = pages?.data?.[0]?.documentId;
    const title = pages?.data?.[0]?.attributes.title;

    if (!documentId) {
        return <NotFound />;
    }
    return redirect(reverse(ROUTES.ABOUT, { id: documentId, slug: slugify(title ?? '') }));
};

export default About;
