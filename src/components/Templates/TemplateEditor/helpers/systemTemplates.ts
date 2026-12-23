import { DATATYPE_CLASS_MESSAGE, isDatatypeId } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { CLASSES, PREDICATES, PROTECTED_TEMPLATE_CLASSES, RESOURCES } from '@/constants/graphSettings';

/**
 * The classes the ORKG itself relies on (`CLASSES` in graphSettings) plus the custom list of
 * protected template classes (`PROTECTED_TEMPLATE_CLASSES`): their templates are part of the system.
 */
const SYSTEM_CLASS_IDS = new Set<string>([...Object.values(CLASSES), ...Object.values(PROTECTED_TEMPLATE_CLASSES)]);

export const isSystemClass = (classId?: string | null): boolean => !!classId && SYSTEM_CLASS_IDS.has(classId);

/** The resources the ORKG itself relies on (`RESOURCES` in graphSettings): they are never given a template of their own. */
const SYSTEM_RESOURCE_IDS = new Set<string>(Object.values(RESOURCES));

export const isSystemResource = (resourceId?: string | null): boolean => !!resourceId && SYSTEM_RESOURCE_IDS.has(resourceId);

/** The properties the ORKG itself relies on (`PREDICATES` in graphSettings). */
const SYSTEM_PREDICATE_IDS = new Set<string>(Object.values(PREDICATES));

export const isSystemPredicate = (predicateId?: string | null): boolean => !!predicateId && SYSTEM_PREDICATE_IDS.has(predicateId);

/** A template describing a system class; only curators may change it (enforced in the UI only). */
export const isSystemTemplate = (draft?: Pick<TemplateDraft, 'targetClass'> | null): boolean => isSystemClass(draft?.targetClass?.id);

export const SYSTEM_TEMPLATE_MESSAGE = 'This template describes a class the ORKG itself relies on. Only curators can edit it.';

export const SYSTEM_CLASS_MESSAGE = 'Only curators can give a template a class the ORKG itself relies on.';

/**
 * Why `classId` cannot be the target class of a template, or null when it can: literal datatypes
 * never get a template (their values are literals), system classes are for curators.
 */
export const targetClassProblem = (classId: string | null | undefined, isCurationAllowed: boolean): string | null => {
    if (isDatatypeId(classId)) {
        return DATATYPE_CLASS_MESSAGE;
    }
    return isSystemClass(classId) && !isCurationAllowed ? SYSTEM_CLASS_MESSAGE : null;
};
