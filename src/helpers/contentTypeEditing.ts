import { lowerCase } from 'lodash';

import { RESOURCE_UPDATE_RESTRICTED_CLASSES } from '@/constants/contentTypes';
import { getDedicatedPage } from '@/utilsTyped';

export type ContentTypeEditRestriction = {
    typeLabel: string;
    /** Absent when the class has no dedicated page, e.g. sections and shapes. */
    href?: string;
};

const getContentTypeEditRestriction = (entity?: { id: string; label?: string; classes?: string[] }): ContentTypeEditRestriction | undefined => {
    if (!entity) {
        return undefined;
    }
    const classId = entity.classes?.find((c) => RESOURCE_UPDATE_RESTRICTED_CLASSES.includes(c));
    if (!classId) {
        return undefined;
    }
    const dedicatedPage = getDedicatedPage(entity);
    return {
        typeLabel: dedicatedPage ? lowerCase(dedicatedPage.label) : lowerCase(classId),
        href: dedicatedPage?.href,
    };
};

export default getContentTypeEditRestriction;
