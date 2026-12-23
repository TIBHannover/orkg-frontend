import { omit } from 'lodash';

import type { OptionType } from '@/components/Autocomplete/types';
import { renamePlaceholders } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import { isTemporaryId, TEMP_ID_PREFIX } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef, PendingEntity, PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { ENTITIES } from '@/constants/graphSettings';
import { guid } from '@/utils';

export type PendingKind = PendingEntity['kind'];

export type PendingEntityValues = {
    label: string;
    description?: string;
    uri?: string | null;
    parentClass?: EntityRef | null;
    /** A class picked from an external ontology: imported on Save, see `PendingEntity`. */
    ontology?: string;
};

/** A pending ref: a `tmp-class-…` or `tmp-predicate-…` id carrying what is needed to create the entity on Save. */
export type PendingRef = EntityRef & { pending: PendingEntity };

export const isPendingRef = (ref: EntityRef | null | undefined): ref is PendingRef => !!ref?.pending && isTemporaryId(ref.id);

export const createPendingRef = (
    kind: PendingKind,
    { label, description = '', uri = null, parentClass = null, ontology }: PendingEntityValues,
): PendingRef => {
    const trimmedUri = uri?.trim() || null;
    return {
        id: `${TEMP_ID_PREFIX}${kind}-${guid()}`,
        label: label.trim(),
        _class: kind === 'class' ? ENTITIES.CLASS : ENTITIES.PREDICATE,
        ...(trimmedUri ? { uri: trimmedUri } : {}),
        pending: {
            kind,
            description: description.trim(),
            uri: trimmedUri,
            ...(kind === 'class' ? { parentClass } : {}),
            ...(kind === 'class' && ontology && trimmedUri ? { ontology } : {}),
        },
    };
};

/** Whether Save imports the class from its ontology (by uri) instead of creating it. */
export const isImportedClass = (ref: PendingRef): boolean => ref.pending.kind === 'class' && !!ref.pending.ontology && !!ref.pending.uri;

/** What a pending entity becomes on Save, for the pickers and the save review. */
export const describePending = (ref: PendingRef): string => {
    if (ref.pending.description) {
        return ref.pending.description;
    }
    if (isImportedClass(ref)) {
        return `Class of ${ref.pending.ontology}, imported when you save`;
    }
    return `New ${ref.pending.kind === 'class' ? 'class' : 'property'}, created when you save`;
};

/**
 * The pending class standing for an option of an external ontology: the one already in the drafts
 * for that uri, or a new one. Null when the option cannot be imported (no ontology or no uri).
 */
export const pendingClassFromExternal = (
    pendingClasses: PendingRef[],
    option: { label: string; uri?: string | null; ontology?: string },
): PendingRef | null => {
    const uri = option.uri?.trim();
    if (!uri || !option.ontology) {
        return null;
    }
    return (
        pendingClasses.find((entity) => entity.pending.uri === uri) ??
        createPendingRef('class', { label: option.label, uri, ontology: option.ontology })
    );
};

/** The pending entity a picker should reuse for a typed label (trimmed, case-sensitive), if one exists. */
export const findPendingByLabel = <T extends EntityRef>(entities: T[], label: string): T | undefined => {
    const wanted = label.trim();
    return wanted ? entities.find((entity) => entity.label === wanted) : undefined;
};

/** A ref as an Autocomplete option; a pending one has no backend page to link to and says when it is created. */
export const toEntityOption = (ref: EntityRef): OptionType =>
    (isPendingRef(ref)
        ? {
              ...ref,
              description: describePending(ref),
              hideLink: true,
          }
        : { ...ref }) as OptionType;

const draftRefs = (draft: TemplateDraft): (EntityRef | null)[] => [
    draft.targetClass,
    ...draft.properties.flatMap((property) => [property.path, property.range.kind === 'class' ? property.range.class : null]),
];

/**
 * Every pending class and predicate the drafts point at (target class, property path, class range,
 * and the pending parent class of a pending class), deduplicated by id, in the order they are met.
 */
export const collectPendingEntities = (drafts: TemplateDraft[]): PendingRef[] => {
    const seen = new Map<string, PendingRef>();
    const visit = (ref: EntityRef | null | undefined) => {
        if (!isPendingRef(ref) || seen.has(ref.id)) {
            return;
        }
        seen.set(ref.id, ref);
        visit(ref.pending.parentClass);
    };
    drafts.forEach((draft) => draftRefs(draft).forEach(visit));
    return [...seen.values()];
};

/** Temporary id → backend id of the entities created by a save. */
export type EntityIdMap = Record<string, string>;

const resolveRef = (ref: EntityRef, idMap: EntityIdMap): EntityRef => {
    const resolvedId = idMap[ref.id];
    if (resolvedId) {
        // created: the ref becomes a plain one, so a retry never creates it again
        return { ...omit(ref, 'pending'), id: resolvedId };
    }
    const parent = ref.pending?.parentClass;
    if (ref.pending && parent) {
        const resolvedParent = resolveRef(parent, idMap);
        if (resolvedParent !== parent) {
            return { ...ref, pending: { ...ref.pending, parentClass: resolvedParent } };
        }
    }
    return ref;
};

const resolveNullableRef = (ref: EntityRef | null, idMap: EntityIdMap): EntityRef | null => (ref ? resolveRef(ref, idMap) : ref);

const resolveProperty = (property: PropertyShapeDraft, idMap: EntityIdMap): PropertyShapeDraft => {
    const path = resolveNullableRef(property.path, idMap);
    const rangeClass = property.range.kind === 'class' ? resolveRef(property.range.class, idMap) : null;
    const isRangeChanged = property.range.kind === 'class' && rangeClass !== property.range.class;
    if (path === property.path && !isRangeChanged) {
        return property;
    }
    return { ...property, path, range: isRangeChanged && rangeClass ? { kind: 'class', class: rangeClass } : property.range };
};

/**
 * Swaps the temporary ids of created entities for their backend ids (target class, property paths,
 * class ranges and the parent class of a still pending class) and drops their `pending` payload.
 * Returns the same draft when nothing in it changes.
 */
export const replacePendingIds = (draft: TemplateDraft, idMap: EntityIdMap): TemplateDraft => {
    if (Object.keys(idMap).length === 0) {
        return draft;
    }
    const targetClass = resolveNullableRef(draft.targetClass, idMap);
    const properties = draft.properties.map((property) => resolveProperty(property, idMap));
    const isPropertiesChanged = properties.some((property, index) => property !== draft.properties[index]);
    // the formatted label names its properties by predicate id, temporary ones included
    const formattedLabel = renamePlaceholders(draft.formattedLabel, idMap);
    if (targetClass === draft.targetClass && !isPropertiesChanged && formattedLabel === draft.formattedLabel) {
        return draft;
    }
    return { ...draft, targetClass, formattedLabel, properties: isPropertiesChanged ? properties : draft.properties };
};

/** `replacePendingIds` over a record of drafts; returns the same record when no draft changes. */
export const replacePendingIdsInAll = (templates: Record<string, TemplateDraft>, idMap: EntityIdMap): Record<string, TemplateDraft> => {
    let isChanged = false;
    const next = Object.fromEntries(
        Object.entries(templates).map(([id, draft]) => {
            const resolved = replacePendingIds(draft, idMap);
            isChanged ||= resolved !== draft;
            return [id, resolved];
        }),
    );
    return isChanged ? next : templates;
};
