import type { CSL, CSLName } from '@citation-js/core';
import { unescape } from 'he';
import { isString } from 'lodash';
import { MouseEvent } from 'react';
import slugifyString from 'slugify';

import DEDICATED_PAGE_LINKS from '@/components/Resource/hooks/redirectionSettings';
import REGEX from '@/constants/regex';
import { reverse } from '@/lib/namedRoute';
import type { UpdateAuthor } from '@/services/backend/types';

/** The click fields `isModifiedClickEvent` reads, so a React and a native MouseEvent both fit. */
type ModifierKeys = Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'button'>;

/**
 * True when a click should be left to the browser / next-link default
 * (open in new tab/window, download): a modifier key is held or a
 * non-primary button was used. Mirrors next/link's internal isModifiedEvent.
 * Use in Links that intercept plain left-clicks for shallow URL updates.
 */
export const isModifiedClickEvent = (event: ModifierKeys) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;

/**
 * Saves `href` (an object URL, a data URL or any downloadable link) as `fileName`.
 * The anchor is attached to the document because Firefox ignores a click on a detached one.
 */
export const downloadFromHref = (href: string, fileName: string) => {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
};

/** Saves `content` as a file. */
export const downloadTextFile = (content: string, fileName: string, type = 'text/plain') => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    downloadFromHref(url, fileName);
    // revoked on the next task: some browsers cancel a download whose object URL is released in the same one
    setTimeout(() => URL.revokeObjectURL(url), 0);
};

/**
 * Use reverse from '@/lib/namedRoute' and automatically slugifies the slug param
 * @param input string that should be slugified
 */
export const slugify = (input: string) => slugifyString(input.replace('/', ' '), '_');

/**
 * Use reverse from '@/lib/namedRoute' and automatically slugifies the slug param
 * @param route name of the route
 * @param params route params to pass
 * @param params.slug the slug for this param
 */
export const reverseWithSlug = (route: string, params: { [key: string]: string | string[] | undefined; slug?: string }) =>
    reverse(route, { ...params, slug: params.slug ? slugify(params.slug) : undefined });

const getDedicatedLink = (classes?: string[]) => {
    for (const _class of classes ?? []) {
        if (_class in DEDICATED_PAGE_LINKS) {
            // only for a link for the first class occurrence (to prevent problems when a
            // resource has multiple classes form the list), so return
            return DEDICATED_PAGE_LINKS[_class];
        }
    }
    return undefined;
};

export const getDedicatedPage = (resource: { id: string; label?: string; classes?: string[] }) => {
    const dedicatedLink = getDedicatedLink(resource.classes);
    if (!dedicatedLink) {
        return undefined;
    }
    return {
        label: dedicatedLink.label,
        href: reverseWithSlug(dedicatedLink.route, {
            ...(dedicatedLink.getParams
                ? dedicatedLink.getParams(resource)
                : { [dedicatedLink.routeParams!]: resource.id, slug: dedicatedLink.hasSlug ? resource.label : undefined }),
        }),
    };
};

// https://stackoverflow.com/questions/42921220/is-any-solution-to-do-localstorage-setitem-in-asynchronous-way-in-javascript
export const asyncLocalStorage = {
    setItem: (key: string, value: string): Promise<void> =>
        Promise.resolve().then(() => {
            try {
                localStorage.setItem(key, value);
            } catch {
                /* storage unavailable */
            }
        }),
    getItem: (key: string): Promise<string | null> =>
        Promise.resolve().then(() => {
            try {
                return localStorage.getItem(key);
            } catch {
                return null;
            }
        }),
    removeItem: (key: string): Promise<void> =>
        Promise.resolve().then(() => {
            try {
                localStorage.removeItem(key);
            } catch {
                /* storage unavailable */
            }
        }),
};

// Crossref returns fields that are not part of the CSL schema
type CiteEntry = Omit<CSL, 'author'> & {
    subtitle?: string[];
    author?: (CSLName & { ORCID?: string })[];
};

// Crossref titles can contain line breaks and indentation, which the backend rejects in labels
const normalizeWhitespace = (value?: string) => (value ?? '').replace(/\s+/g, ' ').trim();

// TODO: could be part of a 'parseDoi' hook when the add paper wizard is refactored to support hooks
export const parseCiteResult = (paper?: { data: CiteEntry[] } | null) => {
    let paperTitle = '';
    let paperAuthors: UpdateAuthor[] = [];
    let paperPublicationMonth: string | number = '';
    let paperPublicationYear: string | number = '';
    let doi = '';
    let publishedIn = '';
    let url = '';

    try {
        if (!paper?.data?.[0]) {
            return { paperTitle, paperAuthors, paperPublicationMonth, paperPublicationYear, doi, publishedIn, url };
        }
        const [{ title, subtitle, author, issued, DOI, URL, 'container-title': containerTitle }] = paper.data;

        paperTitle = normalizeWhitespace(title);
        if (subtitle && subtitle.length > 0) {
            // include the subtitle
            paperTitle = unescape(`${paperTitle}: ${normalizeWhitespace(subtitle[0])}`);
        }
        if (author) {
            paperAuthors = author.map((_author) => {
                let fullname = [_author.given, _author.family].join(' ').trim();
                if (!fullname) {
                    fullname = _author.literal ? _author.literal : '';
                }
                const orcid = _author.ORCID?.match(REGEX.ORCID)?.[0];
                return {
                    name: unescape(fullname),
                    ...(orcid ? { identifiers: { orcid: [orcid] } } : {}),
                };
            });
        }
        const [year, month]: (string | number)[] = issued?.['date-parts']?.[0] ?? [];

        if (month) {
            paperPublicationMonth = month;
        }
        if (year) {
            paperPublicationYear = year;
        }
        doi = DOI || '';
        url = URL || '';
        if (containerTitle && isString(containerTitle)) {
            publishedIn = unescape(normalizeWhitespace(containerTitle));
        }
    } catch (e) {
        console.error('Error setting paper data: ', e);
    }

    return {
        paperTitle,
        paperAuthors,
        paperPublicationMonth,
        paperPublicationYear,
        doi,
        publishedIn,
        url,
    };
};
