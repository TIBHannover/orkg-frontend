export type CmsResponsePaginated<T> = {
    data: T[];
    meta: {
        pagination: {
            page: number;
            pageSize: number;
            pageCount: number;
            total: number;
        };
    };
};

export type CmsResponseSingle<T> = {
    data: T;
    meta: object;
};

export type CmsEntry = {
    id: number;
    documentId: string;
};

type CmsTimestamps = {
    createdAt: string;
    updatedAt: string;
    publishedAt: string | null;
};

export type LegacyIdCollection = 'about-pages' | 'about-page-categories' | 'help-articles' | 'help-categories';

export type CmsPage = CmsEntry &
    Partial<CmsTimestamps> & {
        title: string;
        content: string;
        url: string;
    };

export type AboutPageCategory = CmsEntry & {
    label: string;
};

export type AboutPage = CmsEntry &
    Partial<CmsTimestamps> & {
        title: string;
        content?: string;
        order: string;
        category?: CmsEntry | null;
    };

export type HelpArticle = CmsEntry &
    Partial<CmsTimestamps> & {
        title: string;
        content?: string;
        order?: string;
        help_category?: (CmsEntry & { title: string }) | null;
    };

export type HelpCategory = CmsEntry &
    Partial<CmsTimestamps> & {
        title: string;
        order: string;
        help_articles?: (CmsEntry & { title: string; order: string })[];
    };

export type Alert = CmsEntry & {
    hideAfterDate: string | null;
    color: string;
    message: string;
};

export type NewsCard = CmsEntry &
    Partial<CmsTimestamps> & {
        title: string;
        message: string;
    };

export type Feedback = CmsEntry & {
    comments: string;
    options: string;
    type: string;
    inputData: {
        value: string;
    };
    outputData: {
        feedback: string;
    };
    llmTask: string;
    createdAt: string;
    updatedAt: string;
};

export type FeedbackType = 'positive' | 'neutral' | 'negative';
