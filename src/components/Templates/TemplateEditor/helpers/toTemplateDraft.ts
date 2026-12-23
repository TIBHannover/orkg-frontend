import { toEntityRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { EntityRef, PropertyRange, PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { ENTITIES } from '@/constants/graphSettings';
import type { PropertyShape, Template } from '@/services/backend/types';
import { guid } from '@/utils';

export const TEMP_ID_PREFIX = 'tmp-';

/** The name of the class created for a template that is given none. */
export const newClassLabel = (templateLabel: string) => `${templateLabel.trim()} [C]`;

export const getTemplateLabel = (draft: { label: string } | null | undefined): string => draft?.label || 'Untitled template';

export const isTemporaryId = (id: string) => id.startsWith(TEMP_ID_PREFIX);

export const createTemporaryId = () => `${TEMP_ID_PREFIX}${guid()}`;

const toRangeFromProperty = (property: PropertyShape): PropertyRange => {
    // the generated client escapes the wire field 'class' as '_class'
    if (property.type === 'resource' && property._class?.id) {
        return { kind: 'class', class: { ...toEntityRef(property._class), _class: ENTITIES.CLASS } };
    }
    if ('datatype' in property && property.datatype?.id) {
        return { kind: 'datatype', datatype: toEntityRef(property.datatype) };
    }
    return { kind: 'none' };
};

const toInputString = (value: number | string | null | undefined): string => (value === null || value === undefined ? '' : String(value));

export const toPropertyShapeDraft = (property: PropertyShape, key: string = guid()): PropertyShapeDraft => ({
    key,
    id: property.id,
    label: property.label,
    path: property.path?.id ? { id: property.path.id, label: property.path.label, _class: ENTITIES.PREDICATE } : null,
    placeholder: property.placeholder ?? '',
    description: property.description ?? '',
    minCount: property.minCount ?? null,
    maxCount: property.maxCount ?? null,
    range: toRangeFromProperty(property),
    pattern: 'pattern' in property ? (property.pattern ?? '') : '',
    minInclusive: 'minInclusive' in property ? toInputString(property.minInclusive) : '',
    maxInclusive: 'maxInclusive' in property ? toInputString(property.maxInclusive) : '',
});

const toRefs = (items: { id: string; label: string }[] | undefined): EntityRef[] => (items ?? []).map((item) => toEntityRef(item));

/**
 * Convert a backend template into an editable draft. `keyFor` lets a re-hydration reuse the
 * client keys of an already loaded draft (matched by backend property id), so React keys,
 * canvas handles and the selection survive a reload.
 */
export const toTemplateDraft = (
    template: Template,
    keyFor?: (propertyId: string | undefined, index: number) => string | undefined,
): TemplateDraft => ({
    id: template.id,
    isNew: false,
    label: template.label ?? '',
    description: template.description ?? '',
    targetClass: template.targetClass?.id
        ? { id: template.targetClass.id, label: template.targetClass.label, _class: ENTITIES.CLASS, uri: template.targetClass.uri ?? null }
        : null,
    relations: {
        researchFields: toRefs(template.relations?.researchFields),
        researchProblems: toRefs(template.relations?.researchProblems),
    },
    isClosed: !!template.isClosed,
    hasLabelFormat: !!template.formattedLabel,
    formattedLabel: template.formattedLabel ?? '',
    properties: (template.properties ?? []).map((property, index) => toPropertyShapeDraft(property, keyFor?.(property.id, index) ?? guid())),
    createdBy: template.createdBy ?? null,
    createdAt: template.createdAt ?? null,
    extractionMethod: template.extractionMethod ?? 'UNKNOWN',
    observatories: template.observatories ?? [],
    organizations: template.organizations ?? [],
});

export const createEmptyPropertyShapeDraft = (overrides: Partial<Omit<PropertyShapeDraft, 'key'>> & { key?: string } = {}): PropertyShapeDraft => ({
    key: overrides.key ?? guid(),
    path: null,
    placeholder: '',
    description: '',
    minCount: 0,
    maxCount: null,
    range: { kind: 'none' },
    pattern: '',
    minInclusive: '',
    maxInclusive: '',
    ...overrides,
});

export const createEmptyTemplateDraft = ({
    label,
    targetClass,
    observatories = [],
    organizations = [],
}: {
    label: string;
    targetClass: EntityRef | null;
    observatories?: string[];
    organizations?: string[];
}): TemplateDraft => ({
    id: createTemporaryId(),
    isNew: true,
    label,
    description: '',
    targetClass,
    relations: { researchFields: [], researchProblems: [] },
    isClosed: false,
    hasLabelFormat: false,
    formattedLabel: '',
    properties: [],
    createdBy: null,
    createdAt: null,
    extractionMethod: 'UNKNOWN',
    observatories,
    organizations,
});
