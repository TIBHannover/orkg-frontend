/**
 * Services file for CMS service
 */
import { env } from '@orkg/runtime-env';
import ky from 'ky';
import qs from 'qs';

import {
    AboutPageCategory,
    Alert,
    CmsResponsePaginated,
    CmsResponseSingle,
    Feedback,
    FeedbackType,
    HelpArticle,
    HelpCategory,
    LegacyIdCollection,
    NewsCard,
} from '@/services/cms/types';

export const url = env('NEXT_PUBLIC_CMS_URL');
// Strapi 5 returns flattened entries; this header keeps the Strapi 4 shape (fields wrapped in `attributes`) that the types here describe
const cmsApi = ky.create({ prefixUrl: url, headers: { 'Strapi-Response-Format': 'v4' } });

// an entry keeps its Strapi 4 number only until it is published again
export const getDocumentIdByNumericId = async (collection: LegacyIdCollection, numericId: string) => {
    const query = qs.stringify({ filters: { id: { $eq: numericId } } }, { encodeValuesOnly: true });
    const entries = await cmsApi.get<CmsResponsePaginated<{ documentId: string }>>(collection, { searchParams: query }).json();
    return entries.data[0]?.documentId ?? null;
};

export const getPageByUrl = (_url: string) =>
    cmsApi
        .get<CmsResponsePaginated<HelpArticle>>('pages', {
            searchParams: `filters[url]=${_url}`,
        })
        .json();

export const getAboutPage = (documentId: string) => {
    const query = qs.stringify(
        {
            populate: { category: { fields: ['id'] } },
        },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponseSingle<HelpArticle>>(`about-pages/${documentId}`, {
            searchParams: query,
        })
        .json();
};

export const getAboutPageCategories = () => {
    const query = qs.stringify(
        {
            sort: 'order',
            fields: ['label'],
        },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponsePaginated<AboutPageCategory>>(`about-page-categories`, {
            searchParams: query,
        })
        .json()
        .catch(() => {});
};

export const getAboutPages = (categoryDocumentId?: string) => {
    const query = qs.stringify(
        {
            // pages can share an order value; without the id their sequence is up to the database
            sort: ['order', 'id'],
            pagination: {
                pageSize: 100,
            },
            fields: ['title', 'order'],
            populate: {
                category: {
                    fields: ['id'],
                },
            },

            ...(categoryDocumentId
                ? {
                      filters: {
                          category: {
                              documentId: {
                                  $eq: categoryDocumentId,
                              },
                          },
                      },
                  }
                : {}),
        },
        {
            encodeValuesOnly: true,
        },
    );

    return cmsApi
        .get<CmsResponsePaginated<HelpArticle>>(`about-pages`, {
            searchParams: query,
        })
        .json()
        .catch(() => {});
};

export const getHelpArticle = (documentId: string) => {
    const query = qs.stringify(
        { populate: { help_category: { fields: ['id', 'title'] } } },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponseSingle<HelpArticle>>(`help-articles/${documentId}`, {
            searchParams: query,
        })
        .json();
};

export const getHelpArticles = ({ where }: { where: string }) =>
    cmsApi
        .get<CmsResponsePaginated<HelpArticle>>(`help-articles`, {
            searchParams: where,
        })
        .json();

export const getHelpCategories = () => {
    const query = qs.stringify(
        { sort: 'order', populate: { help_articles: { fields: ['title', 'order'], sort: ['order'] } } },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponsePaginated<HelpArticle>>(`help-categories`, {
            searchParams: query,
        })
        .json();
};

export const getHelpCategory = (documentId: string) => {
    const query = qs.stringify(
        {
            populate: {
                help_articles: {
                    fields: ['title', 'order'],
                    sort: ['order'],
                    filters: {
                        // hide draft articles
                        publishedAt: {
                            $notNull: true,
                        },
                    },
                },
            },
        },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponseSingle<HelpCategory>>(`help-categories/${documentId}`, {
            searchParams: query,
        })
        .json();
};

export const getHomeAlerts = () =>
    cmsApi
        .get<CmsResponsePaginated<Alert>>(`home-alerts?sort=order`)
        .json()
        .catch(() => {});

export const getNewsCards = ({ limit = 10, sort = 'createdAt', filters = {} }) => {
    const query = qs.stringify(
        {
            pagination: { pageSize: limit },
            sort,
            filters,
        },
        {
            encodeValuesOnly: true,
        },
    );
    return cmsApi
        .get<CmsResponsePaginated<NewsCard>>(`news-cards`, {
            searchParams: query,
        })
        .json()
        .catch(() => {});
};

export const createFeedback = ({
    llmTask,
    type,
    options,
    comments,
    inputData,
    outputData,
}: {
    llmTask: string;
    type: FeedbackType;
    options: string;
    comments: string;
    inputData: object;
    outputData: object;
}): Promise<CmsResponsePaginated<Feedback>> =>
    cmsApi.post<CmsResponsePaginated<Feedback>>(`feedbacks`, { json: { data: { llmTask, type, options, comments, inputData, outputData } } }).json();
