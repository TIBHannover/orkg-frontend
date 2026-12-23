import { omit } from 'lodash';

import { isNumberRange, isStringRange } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import type { CreateTemplateParams, PropertyShapeCreateParams } from '@/services/backend/types';

export const toPropertyShapeCreateParams = (property: PropertyShapeDraft): PropertyShapeCreateParams => ({
    label: property.label || 'Property shape',
    placeholder: property.placeholder,
    description: property.description,
    minCount: property.minCount,
    maxCount: property.maxCount,
    path: property.path?.id ?? '',
    ...(property.range.kind === 'datatype' ? { datatype: property.range.datatype.id } : {}),
    ...(isStringRange(property.range) ? { pattern: property.pattern || null } : {}),
    ...(isNumberRange(property.range) ? { minInclusive: property.minInclusive, maxInclusive: property.maxInclusive } : {}),
    // the generated client escapes the wire field 'class' as '_class'
    ...(property.range.kind === 'class' ? { _class: property.range.class.id } : {}),
});

/**
 * Build the create/update payload for a draft. Cleared optional fields are sent as explicit
 * nulls: the backend rejects "" with "must not be blank" and only nulls a field for null.
 */
export const buildTemplateRequest = (draft: TemplateDraft): CreateTemplateParams => ({
    label: draft.label,
    description: draft.description ? draft.description : null,
    formattedLabel: draft.hasLabelFormat && draft.formattedLabel ? draft.formattedLabel : null,
    targetClass: draft.targetClass?.id ?? '',
    relations: {
        researchFields: draft.relations.researchFields.map((item) => item.id),
        researchProblems: draft.relations.researchProblems.map((item) => item.id),
    },
    properties: draft.properties.map(toPropertyShapeCreateParams),
    observatories: draft.observatories,
    organizations: draft.organizations,
    isClosed: draft.isClosed,
});

/** The update payload never carries provenance: ItemMetadata persists it on its own. */
export const buildTemplateUpdateRequest = (draft: TemplateDraft): Omit<CreateTemplateParams, 'observatories' | 'organizations'> =>
    omit(buildTemplateRequest(draft), ['observatories', 'organizations']);
