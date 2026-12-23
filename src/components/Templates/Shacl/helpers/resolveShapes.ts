import { memoize } from 'lodash';

import type { ParsedPropertyShape, ParsedRange, ParsedShape, ShaclRef } from '@/components/Templates/Shacl/helpers/parseShacl';
import { datatypeIdOf, localName, orkgIdOf } from '@/components/Templates/Shacl/helpers/vocabulary';
import { renamePlaceholders } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import { createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { isDatatypeId } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isSystemClass, isSystemPredicate, targetClassProblem } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import {
    createEmptyPropertyShapeDraft,
    createEmptyTemplateDraft,
    isTemporaryId,
    newClassLabel,
} from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type {
    EntityRef,
    PropertyRange,
    PropertyShapeDraft,
    TemplateDraft,
    ValidationIssue,
} from '@/components/Templates/TemplateEditor/helpers/types';
import { selectClassOwners, validateTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';

export type LookupEntity = { id: string; label: string; uri?: string | null };

/**
 * What the resolution asks the ORKG. Each answers null for "there is none" and rejects when the
 * question could not be asked: read as "none", a failed lookup would have the import create a class
 * or a property the ORKG already has.
 */
export type ShaclLookups = {
    classById: (id: string) => Promise<LookupEntity | null>;
    classByUri: (uri: string) => Promise<LookupEntity | null>;
    predicateById: (id: string) => Promise<LookupEntity | null>;
    /** The property declared to be the same as an IRI outside the ORKG. */
    predicateByUri: (uri: string) => Promise<LookupEntity | null>;
    predicateByLabel: (label: string) => Promise<LookupEntity | null>;
    resourceById: (id: string) => Promise<(LookupEntity & { classes: string[] }) | null>;
    templateByClass: (classId: string) => Promise<LookupEntity | null>;
};

export type ResolvedShape = {
    /** The shape as a new template; the classes and properties the ORKG does not have are pending refs, created with it. */
    draft: TemplateDraft;
    /** The template that already describes the target class. A class has one template, so the shape is not imported. */
    existingTemplate: EntityRef | null;
    /** Why the shape cannot be imported as it is. */
    problems: string[];
    /** What was left out or changed on the way. */
    warnings: string[];
};

type ShapeStatus = 'new' | 'existing' | 'invalid';

export const shapeStatus = (shape: ResolvedShape): ShapeStatus => {
    if (shape.existingTemplate) {
        return 'existing';
    }
    return shape.problems.length > 0 ? 'invalid' : 'new';
};

const sameLabel = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();

const refOf = ({ id, label }: LookupEntity, _class: EntityRef['_class']): EntityRef => ({ id, label, _class });

/**
 * An id of the ORKG namespace is only trusted when it leads to the entity the file means: files
 * travel between ORKG instances, where the same id can be another class. The ids the ORKG itself
 * relies on are the same everywhere; any other one must carry the label the file gives it.
 */
const isSameEntity = (found: LookupEntity, ref: ShaclRef, isSystemId: boolean) => isSystemId || !ref.label || sameLabel(found.label, ref.label);

const createResolver = (lookups: ShaclLookups) => {
    // each question is asked once, however many shapes ask it
    const classById = memoize(lookups.classById);
    const classByUri = memoize(lookups.classByUri);
    const predicateById = memoize(lookups.predicateById);
    const predicateByUri = memoize(lookups.predicateByUri);
    const predicateByLabel = memoize(lookups.predicateByLabel);
    const resourceById = memoize(lookups.resourceById);
    // a property is looked for by its label, so two IRIs with one label are one new property
    const newPredicates = new Map<string, EntityRef>();

    const findClass = async (ref: ShaclRef): Promise<EntityRef> => {
        // a literal class is never looked up, let alone created: as a target class it is reported, not imported
        const datatypeId = datatypeIdOf(ref.iri);
        if (datatypeId) {
            return { id: datatypeId, label: datatypeId, _class: ENTITIES.CLASS };
        }
        const id = orkgIdOf(ref.iri, 'class');
        if (id && !isTemporaryId(id)) {
            const found = await classById(id);
            if (found && isSameEntity(found, ref, isSystemClass(id))) {
                return { ...refOf(found, ENTITIES.CLASS), uri: found.uri ?? null };
            }
            if (!found && isSystemClass(id)) {
                // "Resource" and the like have no class record, and are never created
                return { id, label: ref.label ?? id, _class: ENTITIES.CLASS };
            }
        }
        const uri = ref.uri ?? (id ? null : ref.iri);
        const found = uri ? await classByUri(uri) : null;
        if (found) {
            return { ...refOf(found, ENTITIES.CLASS), uri: found.uri ?? uri };
        }
        return createPendingRef('class', { label: ref.label ?? localName(ref.iri), uri });
    };

    /** One ref per class IRI: a new class is the same pending ref wherever the file uses it, so it is created once. */
    const classRef = memoize(findClass, (ref) => ref.iri);

    const predicateRef = async (ref: ShaclRef): Promise<EntityRef> => {
        const id = orkgIdOf(ref.iri, 'predicate');
        if (id && !isTemporaryId(id)) {
            const found = await predicateById(id);
            if (found && isSameEntity(found, ref, isSystemPredicate(id))) {
                return refOf(found, ENTITIES.PREDICATE);
            }
        }
        const uri = id ? null : ref.iri;
        const label = ref.label ?? localName(ref.iri);
        const found = (uri ? await predicateByUri(uri) : null) ?? (await predicateByLabel(label));
        if (found) {
            return refOf(found, ENTITIES.PREDICATE);
        }
        const key = label.trim().toLowerCase();
        const pending = newPredicates.get(key) ?? createPendingRef('predicate', { label, uri });
        newPredicates.set(key, pending);
        return pending;
    };

    /** A research field or problem; null when the ORKG has no such resource of that class under the file's label. */
    const resourceRef = async (ref: ShaclRef, classId: string): Promise<EntityRef | null> => {
        const id = orkgIdOf(ref.iri, 'resource');
        const found = id ? await resourceById(id) : null;
        if (!found || !found.classes.includes(classId) || !isSameEntity(found, ref, false)) {
            return null;
        }
        return refOf(found, ENTITIES.RESOURCE);
    };

    return { classRef, predicateRef, resourceRef, templateByClass: memoize(lookups.templateByClass) };
};

type Resolver = ReturnType<typeof createResolver>;

const datatypeRange = (datatypeId: string): PropertyRange => ({ kind: 'datatype', datatype: { id: datatypeId, label: datatypeId } });

const resolveRange = async (resolver: Resolver, range: ParsedRange): Promise<PropertyRange> => {
    if (range.kind === 'datatype') {
        return datatypeRange(range.datatypeId);
    }
    if (range.kind === 'none') {
        return range;
    }
    // the ref is kept as it is: a new class carries what a save needs to create it
    const ref = await resolver.classRef(range.class);
    // a class the ORKG knows as a literal class (by its `owl:equivalentClass`, say) is a datatype after all
    return isDatatypeId(ref.id) ? datatypeRange(ref.id) : { kind: 'class', class: ref };
};

/** The cardinality, the rules and the texts of a property are what the file says; its path and its range are matched. */
const resolveProperty = async (resolver: Resolver, { path, range, ...stated }: ParsedPropertyShape): Promise<PropertyShapeDraft> => {
    const [pathRef, resolvedRange] = await Promise.all([resolver.predicateRef(path), resolveRange(resolver, range)]);
    return createEmptyPropertyShapeDraft({ ...stated, path: pathRef, range: resolvedRange });
};

/** A template has one property per predicate: of two shapes that end on the same one, the first is kept. */
const dropRepeatedPredicates = (properties: PropertyShapeDraft[], warn: (message: string) => void): PropertyShapeDraft[] => {
    const seen = new Set<string>();
    return properties.filter(({ path }) => {
        if (!path) {
            return true;
        }
        if (seen.has(path.id)) {
            warn(`"${path.label}" is described more than once; only its first description is kept`);
            return false;
        }
        seen.add(path.id);
        return true;
    });
};

const resolveRelations = async (
    resolver: Resolver,
    refs: ShaclRef[],
    classId: string,
    noun: string,
    warn: (message: string) => void,
): Promise<EntityRef[]> => {
    const resolved = await Promise.all(refs.map((ref) => resolver.resourceRef(ref, classId)));
    return resolved.flatMap((entity, index) => {
        if (!entity) {
            warn(`The ${noun} "${refs[index].label ?? localName(refs[index].iri)}" was not found in the ORKG and is left out`);
            return [];
        }
        return [entity];
    });
};

/** The problems the editor words for its own page, in the words of an import. */
const ISSUE_MESSAGES: Partial<Record<ValidationIssue['code'], string>> = {
    NO_PROPERTIES: 'The shape has no property that a template can hold',
    CLASS_ALREADY_HAS_TEMPLATE: 'Another shape of this file already describes this class, and a class has one template',
};

/** Why a draft cannot be stored: what stops a save in the editor stops an import. */
const draftProblems = (draft: TemplateDraft, classOwners: Record<string, string>, isCurationAllowed: boolean): string[] => {
    const classProblem = targetClassProblem(draft.targetClass?.id, isCurationAllowed);
    const labels = new Map(draft.properties.map((property) => [property.key, property.path?.label]));
    const issues = validateTemplateDraft(draft, { classOwners })
        .filter((issue) => issue.level === 'error')
        .map((issue) => {
            const message = ISSUE_MESSAGES[issue.code] ?? issue.message;
            const label = issue.propertyKey ? labels.get(issue.propertyKey) : undefined;
            return label ? `"${label}": ${message}` : message;
        });
    // both name a literal class as target class, in the same words
    return [...new Set([...(classProblem ? [classProblem] : []), ...issues])];
};

type ResolveContext = {
    /** Curators may give a template a class the ORKG itself relies on. */
    isCurationAllowed: boolean;
};

const resolveShape = async (shape: ParsedShape, resolver: Resolver): Promise<Omit<ResolvedShape, 'problems'>> => {
    const warnings = [...shape.warnings];
    const warn = (message: string) => warnings.push(message);

    // a shape without a target class gets a class of its own, like a template started in the editor
    const target: Promise<EntityRef> = shape.targetClass
        ? resolver.classRef(shape.targetClass)
        : Promise.resolve(createPendingRef('class', { label: newClassLabel(shape.label) }));
    const [targetClass, existing, properties, researchFields, researchProblems] = await Promise.all([
        target,
        target.then((ref) => (isTemporaryId(ref.id) ? null : resolver.templateByClass(ref.id))),
        Promise.all(shape.properties.map((property) => resolveProperty(resolver, property))),
        resolveRelations(resolver, shape.researchFields, CLASSES.RESEARCH_FIELD, 'research field', warn),
        resolveRelations(resolver, shape.researchProblems, CLASSES.PROBLEM, 'research problem', warn),
    ]);

    // the label format names its properties by the id the file gives them
    const fileIds = Object.fromEntries(
        shape.properties.map((property, index) => [
            orkgIdOf(property.path.iri, 'predicate') ?? localName(property.path.iri),
            properties[index].path?.id ?? '',
        ]),
    );
    const formattedLabel = renamePlaceholders(shape.formattedLabel, fileIds);

    return {
        draft: {
            ...createEmptyTemplateDraft({ label: shape.label, targetClass }),
            description: shape.description,
            relations: { researchFields, researchProblems },
            isClosed: shape.isClosed,
            hasLabelFormat: !!formattedLabel,
            formattedLabel,
            properties: dropRepeatedPredicates(properties, warn),
        },
        existingTemplate: existing ? refOf(existing, ENTITIES.RESOURCE) : null,
        warnings,
    };
};

/**
 * Matches the shapes of a file against the ORKG and answers them as editor drafts, in the order of the file.
 *
 * - A class is the ORKG class of its id (see `isSameEntity`), else the one with its
 *   `owl:equivalentClass` (or, outside the ORKG namespace, its own IRI) as URI, else a new class.
 * - A property is the ORKG property of its id, else the one declared the same as its IRI, else the
 *   one with exactly its label, else a new property.
 * - A research field or problem the ORKG does not have is left out, with a warning.
 * - A shape whose class already has a template is answered with that template and is not to be
 *   imported; so is the second shape of the file for one class, as a problem.
 *
 * Nothing is created here: new classes and properties are pending refs, shared between the shapes
 * that use them, for the save to create once.
 */
export const resolveShapes = async (shapes: ParsedShape[], lookups: ShaclLookups, context: ResolveContext): Promise<ResolvedShape[]> => {
    const resolver = createResolver(lookups);
    const resolved = await Promise.all(shapes.map((shape) => resolveShape(shape, resolver)));
    // of the shapes that are to become the template of one class, the first keeps it (as `selectClassOwners` has it)
    const classOwners = selectClassOwners(
        Object.fromEntries(resolved.filter((shape) => !shape.existingTemplate).map(({ draft }) => [draft.id, draft])),
    );
    return resolved.map((shape) => ({ ...shape, problems: draftProblems(shape.draft, classOwners, context.isCurationAllowed) }));
};
