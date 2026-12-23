import summarizeValidationRules from '@/components/Templates/Tabs/Overview/helpers/validationRules';
import { describeFormattedLabel } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import { collectPendingEntities, isImportedClass, type PendingKind } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { getRangeBadge, isNumberRange, isStringRange, type RangeBadge, rangeToRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef, PropertyRange, PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';

export const formatCardinality = (minCount: number | null, maxCount: number | null) => `[${minCount ?? 0}..${maxCount ?? '*'}]`;

/** A stored value that differs between the baseline and the draft; `from` is null for a new template or a value that was empty. */
export type ValueChange = { field: string; from: string | null; to: string | null };

/** A property that enters or leaves the template as a whole, with what a canvas row shows of it and its validation rules. */
export type WholePropertyChange = {
    kind: 'added' | 'removed';
    key: string;
    label: string;
    rangeLabel: string | null;
    rangeKind: RangeBadge | null;
    cardinality: string;
    validationRules: string | null;
};

export type PropertyChange = WholePropertyChange | { kind: 'changed'; key: string; label: string; changes: ValueChange[] };

/** A class or property the save creates before the template, because the draft points at it. */
export type NewEntity = { id: string; kind: PendingKind; label: string; description: string };

/** What saving a draft would store, in the words of the inspector: template fields, then its properties. */
export type TemplateChanges = {
    id: string;
    label: string;
    isNew: boolean;
    /** Pending classes and properties of the draft, created first. */
    newEntities: NewEntity[];
    fields: ValueChange[];
    properties: PropertyChange[];
    isReordered: boolean;
    /** The draft differs from its baseline in nothing the backend stores (e.g. a label format switched on but left empty). */
    isEmpty: boolean;
};

type FieldSpec<T> = {
    field: string;
    /** What the user sees. */
    value: (item: T) => string | null;
    /** What decides equality when labels could coincide (ids); defaults to the displayed value. */
    identity?: (item: T) => string | null;
    /** Left out of a new template's listing when it has this value (an unset default). */
    defaultValue?: string;
};

const text = (value: string | null | undefined): string | null => (value && value.trim() ? value : null);
const refLabels = (refs: EntityRef[]): string | null => (refs.length > 0 ? refs.map((ref) => ref.label).join(', ') : null);
const refIds = (refs: EntityRef[]): string | null => (refs.length > 0 ? refs.map((ref) => ref.id).join(',') : null);
const rangeLabel = (range: PropertyRange): string | null => rangeToRef(range)?.label ?? null;
const rangeIdentity = (range: PropertyRange): string | null => (range.kind === 'none' ? null : `${range.kind}:${rangeToRef(range)?.id}`);

// Mirrors buildTemplateRequest: only what reaches the backend counts as a change.
const TEMPLATE_FIELDS: FieldSpec<TemplateDraft>[] = [
    { field: 'Name', value: (draft) => text(draft.label) },
    { field: 'Description', value: (draft) => text(draft.description) },
    { field: 'Target class', value: (draft) => draft.targetClass?.label ?? null, identity: (draft) => draft.targetClass?.id ?? null },
    { field: 'Strict template', value: (draft) => (draft.isClosed ? 'Yes' : 'No'), defaultValue: 'No' },
    {
        field: 'Formatted label',
        value: (draft) =>
            draft.hasLabelFormat && text(draft.formattedLabel) ? describeFormattedLabel(draft.formattedLabel, draft.properties) : null,
        identity: (draft) => (draft.hasLabelFormat ? text(draft.formattedLabel) : null),
    },
    {
        field: 'Research fields',
        value: (draft) => refLabels(draft.relations.researchFields),
        identity: (draft) => refIds(draft.relations.researchFields),
    },
    {
        field: 'Research problems',
        value: (draft) => refLabels(draft.relations.researchProblems),
        identity: (draft) => refIds(draft.relations.researchProblems),
    },
];

const PROPERTY_FIELDS: FieldSpec<PropertyShapeDraft>[] = [
    { field: 'Property', value: (property) => property.path?.label ?? null, identity: (property) => property.path?.id ?? null },
    { field: 'Value type', value: (property) => rangeLabel(property.range), identity: (property) => rangeIdentity(property.range) },
    { field: 'Cardinality', value: (property) => formatCardinality(property.minCount, property.maxCount) },
    { field: 'Placeholder', value: (property) => text(property.placeholder) },
    { field: 'Description', value: (property) => text(property.description) },
    { field: 'Pattern', value: (property) => (isStringRange(property.range) ? text(property.pattern) : null) },
    { field: 'Minimum value', value: (property) => (isNumberRange(property.range) ? text(property.minInclusive) : null) },
    { field: 'Maximum value', value: (property) => (isNumberRange(property.range) ? text(property.maxInclusive) : null) },
];

const diffFields = <T>(specs: FieldSpec<T>[], before: T, after: T): ValueChange[] =>
    specs.flatMap((spec) => {
        const identity = spec.identity ?? spec.value;
        return identity(before) === identity(after) ? [] : [{ field: spec.field, from: spec.value(before), to: spec.value(after) }];
    });

const listFields = <T>(specs: FieldSpec<T>[], item: T): ValueChange[] =>
    specs.flatMap((spec) => {
        const value = spec.value(item);
        return value === null || value === spec.defaultValue ? [] : [{ field: spec.field, from: null, to: value }];
    });

const propertyLabel = (property: PropertyShapeDraft): string => property.path?.label ?? 'Property without a predicate';

const wholeProperty = (kind: 'added' | 'removed', property: PropertyShapeDraft): WholePropertyChange => ({
    kind,
    key: property.key,
    label: propertyLabel(property),
    rangeLabel: rangeLabel(property.range),
    rangeKind: getRangeBadge(property.range),
    cardinality: formatCardinality(property.minCount, property.maxCount),
    validationRules: summarizeValidationRules(property),
});

/**
 * Describe what saving `draft` stores compared with `baseline` (its last loaded or saved copy).
 * Properties are matched by their client key, so a re-linked predicate reads as a change of the
 * same property, while a removed and re-added one reads as removed + added.
 */
export const describeDraftChanges = (draft: TemplateDraft, baseline?: TemplateDraft): TemplateChanges => {
    const label = getTemplateLabel(draft);
    const newEntities = collectPendingEntities([draft]).map((entity) => ({
        id: entity.id,
        kind: entity.pending.kind,
        label: entity.label,
        description: entity.pending.description || (isImportedClass(entity) ? `Imported from ${entity.pending.ontology}` : ''),
    }));
    if (draft.isNew || !baseline) {
        return {
            id: draft.id,
            label,
            isNew: true,
            newEntities,
            fields: listFields(TEMPLATE_FIELDS, draft),
            properties: draft.properties.map((property) => wholeProperty('added', property)),
            isReordered: false,
            isEmpty: false,
        };
    }

    const fields = diffFields(TEMPLATE_FIELDS, baseline, draft);
    const before = new Map(baseline.properties.map((property) => [property.key, property]));
    const after = new Map(draft.properties.map((property) => [property.key, property]));

    const properties = draft.properties.flatMap((property): PropertyChange[] => {
        const previous = before.get(property.key);
        if (!previous) {
            return [wholeProperty('added', property)];
        }
        const changes = diffFields(PROPERTY_FIELDS, previous, property);
        return changes.length > 0 ? [{ kind: 'changed', key: property.key, label: propertyLabel(property), changes }] : [];
    });
    baseline.properties.filter((property) => !after.has(property.key)).forEach((property) => properties.push(wholeProperty('removed', property)));

    const keptBefore = baseline.properties.map((property) => property.key).filter((key) => after.has(key));
    const keptAfter = draft.properties.map((property) => property.key).filter((key) => before.has(key));
    const isReordered = keptBefore.some((key, index) => key !== keptAfter[index]);

    return {
        id: draft.id,
        label,
        isNew: false,
        newEntities,
        fields,
        properties,
        isReordered,
        isEmpty: fields.length === 0 && properties.length === 0 && !isReordered,
    };
};
