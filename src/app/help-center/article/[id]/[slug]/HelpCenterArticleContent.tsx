import { Breadcrumbs } from '@heroui/react';
import { notFound, redirect } from 'next/navigation';

import { loadHelpArticle } from '@/app/help-center/article/[id]/[slug]/help-article-data';
import TitleBar from '@/components/TitleBar/TitleBar';
import Container from '@/components/Ui/Structure/Container';
import ROUTES from '@/constants/routes';
import { parseMarkdown } from '@/lib/markdown';
import { reverse } from '@/lib/namedRoute';
import { reverseWithSlug, slugify } from '@/utilsTyped';

type HelpCenterArticleContentProps = {
    params: Promise<{ id: string; slug: string }>;
};

const cmsProseClass = 'prose mt-4 [&_img]:max-w-full [&_img]:h-auto';

export default async function HelpCenterArticleContent({ params }: HelpCenterArticleContentProps) {
    const { id, slug: slugParam } = await params;
    if (!id) {
        notFound();
    }

    const pageData = await loadHelpArticle(id);
    if (!pageData) {
        notFound();
    }

    const title = pageData.attributes?.title ?? '';
    const expectedSlug = slugify(title);
    const isLegacyNumericId = id !== pageData.documentId;
    if (isLegacyNumericId || (title && decodeURIComponent(slugParam) !== expectedSlug)) {
        redirect(reverseWithSlug(ROUTES.HELP_CENTER_ARTICLE, { id: pageData.documentId, slug: title }));
    }

    const rawContent = pageData.attributes?.content ?? '';

    // Some legacy CMS articles use <meta http-equiv="refresh"> to redirect to a new URL.
    // DOMPurify strips <meta> tags, so we handle this server-side before rendering.
    const metaRefreshMatch =
        rawContent.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["']?\d+;\s*url=([^"'\s>]+)/i) ??
        rawContent.match(/<meta[^>]+content=["']?\d+;\s*url=([^"'\s>]+)[^>]*http-equiv=["']?refresh["']?/i);
    if (metaRefreshMatch?.[1]) {
        redirect(metaRefreshMatch[1]);
    }

    const html = parseMarkdown(rawContent);

    return (
        <div>
            <TitleBar>Help center</TitleBar>
            <Container>
                <div className="box rounded pt-6 pb-6 pl-12 pr-12">
                    <Breadcrumbs className="gap-1">
                        <Breadcrumbs.Item href={ROUTES.HELP_CENTER}>Help center</Breadcrumbs.Item>
                        {pageData.attributes?.help_category?.data && (
                            <Breadcrumbs.Item
                                href={reverse(ROUTES.HELP_CENTER_CATEGORY, {
                                    id: pageData.attributes.help_category.data?.documentId,
                                })}
                            >
                                {pageData.attributes.help_category.data?.attributes?.title}
                            </Breadcrumbs.Item>
                        )}
                        <Breadcrumbs.Item>{pageData.attributes?.title}</Breadcrumbs.Item>
                    </Breadcrumbs>
                    <h1 className="text-3xl my-6">{pageData.attributes?.title}</h1>
                    <div className={cmsProseClass} dangerouslySetInnerHTML={{ __html: html }} />
                </div>
            </Container>
        </div>
    );
}
