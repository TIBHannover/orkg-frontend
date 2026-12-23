import { maxBy, uniqBy, upperFirst } from 'lodash';

import { isDatatypeId } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isSystemClass, isSystemResource } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import {
    createEmptyPropertyShapeDraft,
    createEmptyTemplateDraft,
    newClassLabel,
    TEMP_ID_PREFIX,
} from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef, PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import type {
    DescribedResource,
    ExtractionInput,
    ExtractionResult,
    PropertyEvidence,
    SkippedProperty,
    TemplateProposal,
} from '@/components/Templates/TemplatesFromResource/helpers/types';
import { getConfigByClassId, getConfigByType } from '@/constants/DataTypes';
import { CLASSES, ENTITIES, PREDICATES } from '@/constants/graphSettings';
import type { Statement, Template } from '@/services/backend/types';

export const DEFAULT_MAX_DEPTH = 3;
const DEFAULT_MAX_SAMPLES = 3;

type Thing = Statement['object'];
type ResourceThing = Extract<Thing, { _class: 'resource' }>;
type LiteralThing = Extract<Thing, { _class: 'literal' }>;

const isResource = (thing: Thing | undefined): thing is ResourceThing => thing?._class === ENTITIES.RESOURCE;
const isLiteral = (thing: Thing): thing is LiteralThing => thing._class === ENTITIES.LITERAL;

/** One predicate of a subject, with every statement that uses it, in the order the predicates were met. */
export type PredicateGroup = { path: EntityRef; statements: Statement[] };

const templateRef = (template: Template): EntityRef => ({ id: template.id, label: template.label });

/** The statements of one subject grouped by predicate, in the order the predicates were met. */
const groupByPredicate = (statements: Statement[]): PredicateGroup[] => {
    const groups = new Map<string, PredicateGroup>();
    statements.forEach((statement) => {
        const { id, label } = statement.predicate;
        const group = groups.get(id) ?? { path: { id, label, _class: ENTITIES.PREDICATE }, statements: [] };
        group.statements.push(statement);
        groups.set(id, group);
    });
    return [...groups.values()];
};

const valueLabel = (thing: Thing): string => (isResource(thing) && thing.formattedLabel ? thing.formattedLabel : thing.label);

export type UncoveredPredicates = {
    /** Predicates no applied template describes, and that are not excluded. */
    uncovered: PredicateGroup[];
    /** Predicates left out because a template that applies to the resource already describes them. */
    skipped: SkippedProperty[];
};

/**
 * Which predicates of one resource no template applying to it describes yet.
 *
 * `statements` are that subject's own statements, not a subgraph: the extraction calls this for
 * every node, and a caller that already has the resource's statements (the DataBrowser) can ask
 * the same question without loading anything else. The research problem is excluded only for the
 * analysed resource (`isRoot`); nested resources keep it when it is one of their properties.
 */
export const findUncoveredPredicates = ({
    statements,
    templates,
    isRoot,
    excludedPredicateIds = [],
}: {
    statements: Statement[];
    templates: Template[];
    isRoot: boolean;
    excludedPredicateIds?: readonly string[];
}): UncoveredPredicates => {
    const coveredBy = new Map<string, Template>();
    templates.forEach((template) =>
        (template.properties ?? []).forEach((property) => {
            if (property.path?.id && !coveredBy.has(property.path.id)) {
                coveredBy.set(property.path.id, template);
            }
        }),
    );
    const excluded = new Set(excludedPredicateIds);
    const groups = groupByPredicate(statements);
    const skipped = groups
        .filter((group) => coveredBy.has(group.path.id))
        .map((group) => ({ path: group.path, template: templateRef(coveredBy.get(group.path.id)!) }));
    const uncovered = groups.filter(
        (group) => !coveredBy.has(group.path.id) && !excluded.has(group.path.id) && !(isRoot && group.path.id === PREDICATES.HAS_RESEARCH_PROBLEM),
    );
    return { uncovered, skipped };
};

type NodeRole =
    /** Gets a template of its own (shared with the other resources of the same group). */
    | { role: 'described'; groupKey: string }
    /** One of its classes already has a template: that template describes it, no second one is proposed. */
    | { role: 'templated'; classId: string }
    /** Nothing to describe (no uncovered property, or too deep); only its class matters, as the range of the property leading to it. */
    | { role: 'plain'; classId: string | null };

type Node = {
    resource: DescribedResource;
    depth: number;
    via: EntityRef | null;
    uncovered: PredicateGroup[];
    skipped: SkippedProperty[];
    applied: Template[];
} & NodeRole;

/**
 * Proposes templates from the structure of a resource: one for the resource itself, one per class
 * (or per property, for values without a class) of the nested resources reached through the
 * proposed properties. Pure and synchronous, so the same input always gives the same proposals, and
 * so the work can move behind a backend endpoint without touching the review dialog.
 *
 * Rules:
 * - a property already described by a template that applies to the resource (through one of its
 *   classes, or the template of "Resource") is skipped and reported, never proposed again;
 * - the research problem of the analysed resource becomes a relation of its template, not a property;
 * - a nested resource whose class already has a template is left to that template; the property
 *   leading to it takes that class as its range, which links the templates;
 * - a nested resource is left the same way when one of its classes is a system class (a class the
 *   ORKG relies on) or when the resource itself is a system resource (one of `RESOURCES`): no
 *   template is proposed and the walk stops there, but the property leading to it stays, with that
 *   system class as its range (or the resource's other class, or "any resource" when it has none);
 * - a nested resource without a free class gets a new class named after the property leading to it,
 *   shared by every value of that property; a resource with a free class (no template, not a class
 *   the ORKG relies on) reuses that class;
 * - the range of a property is the datatype its literal values agree on, the class its resource
 *   values agree on, "any resource" when they do not, and nothing when literals and resources mix;
 * - cardinalities stay open (min 0) and a property met once on every resource is limited to one value.
 */
export const extractTemplateProposals = (input: ExtractionInput): ExtractionResult => {
    const { root, statements, templatesByClass, classLabels, context = {}, options = {} } = input;
    const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
    const maxSamples = options.maxSamples ?? DEFAULT_MAX_SAMPLES;

    const outgoing = new Map<string, Statement[]>();
    const things = new Map<string, Thing>();
    statements.forEach((statement) => {
        const subjectStatements = outgoing.get(statement.subject.id);
        if (subjectStatements) {
            subjectStatements.push(statement);
        } else {
            outgoing.set(statement.subject.id, [statement]);
        }
        things.set(statement.subject.id, statement.subject);
        things.set(statement.object.id, statement.object);
    });

    const describe = (id: string): DescribedResource => {
        if (id === root.id) {
            return root;
        }
        const thing = things.get(id);
        return { id, label: thing?.label ?? id, classes: isResource(thing) ? (thing.classes ?? []) : [] };
    };
    const templateOf = (classId: string): Template | undefined => templatesByClass[classId];
    const classRef = (id: string): EntityRef => ({ id, label: classLabels[id] ?? id, _class: ENTITIES.CLASS });
    /** The class standing for a resource when it gets no template of its own. */
    const rangeClassOf = (classes: string[]): string | null => classes.find((id) => !isDatatypeId(id)) ?? null;

    // the research problem of the analysed resource is template metadata, never one of its properties
    const problemsOnRoot: EntityRef[] = (outgoing.get(root.id) ?? [])
        .filter(
            (statement) =>
                statement.predicate.id === PREDICATES.HAS_RESEARCH_PROBLEM &&
                isResource(statement.object) &&
                statement.object.classes?.includes(CLASSES.PROBLEM),
        )
        .map((statement) => ({ id: statement.object.id, label: statement.object.label, _class: ENTITIES.RESOURCE }));

    // breadth-first over the resources reached through proposed properties
    const nodes = new Map<string, Node>();
    const queue: { id: string; depth: number; via: EntityRef | null }[] = [{ id: root.id, depth: 0, via: null }];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const { id, depth, via } = queue[cursor];
        if (nodes.has(id) || (depth > 0 && !isResource(things.get(id)))) {
            continue;
        }
        const resource = describe(id);
        const applied = uniqBy(
            [CLASSES.RESOURCE, ...resource.classes].map(templateOf).filter((template): template is Template => !!template),
            'id',
        );
        const { uncovered, skipped } = findUncoveredPredicates({
            statements: outgoing.get(id) ?? [],
            templates: applied,
            isRoot: depth === 0,
            excludedPredicateIds: context.excludedPredicateIds,
        });

        const templatedClass = resource.classes.find((classId) => templateOf(classId));
        // a system class wins over any other class the resource also carries, so the parent property
        // points at Paper, Research field, … rather than at a free class listed first
        const systemClassId = resource.classes.find((classId) => isSystemClass(classId));
        let role: NodeRole;
        if (depth > 0 && templatedClass) {
            role = { role: 'templated', classId: templatedClass };
        } else if (depth > 0 && (systemClassId || isSystemResource(id))) {
            role = { role: 'plain', classId: systemClassId ?? rangeClassOf(resource.classes) };
        } else if (uncovered.length === 0 || depth > maxDepth) {
            role = { role: 'plain', classId: rangeClassOf(resource.classes) };
        } else {
            const freeClass = resource.classes.find((classId) => !isSystemClass(classId) && !isDatatypeId(classId) && !templateOf(classId));
            let groupKey = 'root';
            if (freeClass) {
                groupKey = `class:${freeClass}`;
            } else if (depth > 0) {
                groupKey = `via:${via!.id}`;
            }
            role = { role: 'described', groupKey };
            uncovered.forEach((group) =>
                group.statements.forEach((statement) => {
                    if (isResource(statement.object)) {
                        queue.push({ id: statement.object.id, depth: depth + 1, via: group.path });
                    }
                }),
            );
        }
        nodes.set(id, { resource, depth, via, uncovered, skipped, applied, ...role });
    }

    // one proposal per group, in the order the groups were reached (the analysed resource first)
    const groups = new Map<string, Node[]>();
    nodes.forEach((node) => {
        if (node.role === 'described') {
            const members = groups.get(node.groupKey);
            if (members) {
                members.push(node);
            } else {
                groups.set(node.groupKey, [node]);
            }
        }
    });
    const rootLabel = (context.researchProblems?.[0] ?? problemsOnRoot[0])?.label || context.label?.trim() || root.label;
    const identities = [...groups.entries()].map(([groupKey, members], index) => {
        const [first] = members;
        const existingClassId = groupKey.startsWith('class:') ? groupKey.slice('class:'.length) : null;
        let label = rootLabel;
        if (first.depth > 0) {
            label = existingClassId ? classRef(existingClassId).label : upperFirst(first.via!.label);
        }
        const targetClass: EntityRef = existingClassId
            ? classRef(existingClassId)
            : { id: `${TEMP_ID_PREFIX}class-${index}`, label: newClassLabel(label), _class: ENTITIES.CLASS };
        return { key: `${TEMP_ID_PREFIX}proposal-${index}`, groupKey, label, targetClass, isNewClass: !existingClassId, members, first };
    });
    const classByGroup = new Map(identities.map((identity) => [identity.groupKey, identity.targetClass]));

    /** The class that stands for a value, or null when nothing is known about it. */
    const rangeRefOf = (thing: Thing): EntityRef | null => {
        if (thing._class === ENTITIES.CLASS) {
            return classRef(CLASSES.CLASS);
        }
        if (thing._class === ENTITIES.PREDICATE) {
            return classRef(CLASSES.PREDICATE);
        }
        const node = nodes.get(thing.id);
        if (node?.role === 'described') {
            return classByGroup.get(node.groupKey) ?? null;
        }
        if (node?.role === 'templated') {
            return classRef(node.classId);
        }
        const classId = node?.role === 'plain' ? node.classId : rangeClassOf(isResource(thing) ? (thing.classes ?? []) : []);
        return classId ? classRef(classId) : null;
    };

    const literalRange = (literals: LiteralThing[]): PropertyRange => {
        const counts = new Map<string, number>();
        literals.forEach((literal) => {
            const { classId } = getConfigByType(literal.datatype);
            counts.set(classId, (counts.get(classId) ?? 0) + 1);
        });
        // the most frequent datatype; a tie goes to the one met first
        const datatypeId = maxBy([...counts], ([, count]) => count)?.[0] ?? CLASSES.STRING;
        return { kind: 'datatype', datatype: { id: datatypeId, label: getConfigByClassId(datatypeId).name } };
    };

    const inferRange = (objects: Thing[]): PropertyRange => {
        if (objects.every(isLiteral)) {
            return literalRange(objects);
        }
        if (objects.some(isLiteral)) {
            return { kind: 'none' };
        }
        const refs = objects.map(rangeRefOf);
        const [first] = refs;
        if (first && refs.every((ref) => ref?.id === first.id)) {
            return { kind: 'class', class: first };
        }
        return { kind: 'class', class: classRef(CLASSES.RESOURCE) };
    };

    const proposals: TemplateProposal[] = identities.map((identity) => {
        const byPredicate = new Map<string, { path: EntityRef; statements: Statement[]; perResource: number[] }>();
        identity.members.forEach((node) =>
            node.uncovered.forEach((group) => {
                const entry = byPredicate.get(group.path.id) ?? { path: group.path, statements: [], perResource: [] };
                entry.statements.push(...group.statements);
                entry.perResource.push(group.statements.length);
                byPredicate.set(group.path.id, entry);
            }),
        );
        const evidence: Record<string, PropertyEvidence> = {};
        const properties = [...byPredicate.values()].map(({ path, statements: propertyStatements, perResource }) => {
            const key = `${identity.key}:${path.id}`;
            const objects = propertyStatements.map((statement) => statement.object);
            evidence[key] = {
                occurrences: propertyStatements.length,
                resources: perResource.length,
                samples: [...new Set(objects.map(valueLabel))].slice(0, maxSamples),
            };
            return createEmptyPropertyShapeDraft({
                key,
                path,
                range: inferRange(objects),
                minCount: 0,
                maxCount: Math.max(...perResource) > 1 ? null : 1,
            });
        });
        const isRoot = identity.first.depth === 0;
        const draft = {
            ...createEmptyTemplateDraft({
                label: identity.label,
                targetClass: identity.targetClass,
                observatories: context.observatories,
                organizations: context.organizations,
            }),
            id: identity.key,
            relations: {
                researchFields: context.researchFields ?? [],
                researchProblems: isRoot ? uniqBy([...(context.researchProblems ?? []), ...problemsOnRoot], 'id') : [],
            },
            properties,
        };
        return {
            key: identity.key,
            depth: identity.first.depth,
            via: identity.first.via,
            draft,
            isNewClass: identity.isNewClass,
            resources: identity.members.map((node) => node.resource),
            evidence,
            skipped: uniqBy(
                identity.members.flatMap((node) => node.skipped),
                (item) => item.path.id,
            ),
        };
    });

    return { proposals, appliedTemplates: (nodes.get(root.id)?.applied ?? []).map(templateRef), root };
};

export default extractTemplateProposals;
