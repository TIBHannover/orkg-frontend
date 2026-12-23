import { sortBy } from 'lodash';
import { type Literal, type NamedNode, Parser, type Quad, Store, type Term } from 'n3';

import { orkgp, owl, rdf, rdfs, sh } from '@/components/Templates/Shacl/helpers/terms';
import { datatypeIdOf, localName, NAMESPACES } from '@/components/Templates/Shacl/helpers/vocabulary';
import { PREDICATES } from '@/constants/graphSettings';

/** A class, a property or a resource as the file names it; nothing here says whether the ORKG knows it. */
export type ShaclRef = {
    iri: string;
    /** Its `rdfs:label` in the file. */
    label: string | null;
    /** Its `owl:equivalentClass` in the file (classes only). */
    uri: string | null;
};

export type ParsedRange = { kind: 'datatype'; datatypeId: string } | { kind: 'class'; class: ShaclRef } | { kind: 'none' };

export type ParsedPropertyShape = {
    path: ShaclRef;
    range: ParsedRange;
    minCount: number | null;
    maxCount: number | null;
    pattern: string;
    minInclusive: string;
    maxInclusive: string;
    placeholder: string;
    description: string;
};

export type ParsedShape = {
    label: string;
    description: string;
    formattedLabel: string;
    targetClass: ShaclRef | null;
    researchFields: ShaclRef[];
    researchProblems: ShaclRef[];
    isClosed: boolean;
    /** In `sh:order`; the ones without an order follow, as the file lists them. */
    properties: ParsedPropertyShape[];
    /** What of the shape a template cannot hold, and was left out. */
    warnings: string[];
};

/** The SHACL terms a template has a place for (on a node shape, on a property shape), and the ones that constrain nothing. */
const READ_TERMS = new Set([
    'targetClass',
    'property',
    'closed',
    'ignoredProperties',
    'path',
    'minCount',
    'maxCount',
    'datatype',
    'class',
    'node',
    'pattern',
    'minInclusive',
    'maxInclusive',
    'order',
    'name',
    'description',
    'message',
    'severity',
    'group',
]);

const isNamed = (term: Term | undefined): term is NamedNode => term?.termType === 'NamedNode';

/**
 * The literal a reader of the app expects among several: the one without a language, else the English
 * one, else the first. A blank one says nothing, and is no answer.
 */
const pickText = (terms: Term[]): string | null => {
    const literals = terms.filter((term): term is Literal => term.termType === 'Literal' && term.value.trim() !== '');
    const picked = literals.find((item) => !item.language) ?? literals.find((item) => item.language.toLowerCase().startsWith('en')) ?? literals[0];
    return picked ? picked.value : null;
};

const toCount = (value: string | null): number | null => (value !== null && /^\d+$/.test(value.trim()) ? Number(value) : null);

const toOrder = (value: string | null): number => {
    const order = value === null || value.trim() === '' ? Number.NaN : Number(value);
    return Number.isFinite(order) ? order : Number.POSITIVE_INFINITY;
};

const prefixed = (name: string) => `sh:${name}`;

const createReader = (store: Store) => {
    const objects = (subject: Term, predicate: Term): Term[] => store.getObjects(subject, predicate, null);
    const text = (subject: Term, ...predicates: Term[]): string | null => {
        for (const predicate of predicates) {
            const value = pickText(objects(subject, predicate));
            if (value !== null) {
                return value;
            }
        }
        return null;
    };
    const named = (subject: Term, predicate: Term): NamedNode | undefined => objects(subject, predicate).find(isNamed);
    const toRef = (node: NamedNode): ShaclRef => ({
        iri: node.value,
        label: text(node, rdfs('label')),
        uri: named(node, owl('equivalentClass'))?.value ?? null,
    });
    /** The SHACL terms on a shape that no template field holds. */
    const unreadTerms = (subject: Term): string[] => [
        ...new Set(
            store
                .getPredicates(subject, null, null)
                .filter((predicate) => predicate.value.startsWith(NAMESPACES.sh))
                .map((predicate) => predicate.value.slice(NAMESPACES.sh.length))
                .filter((name) => !READ_TERMS.has(name)),
        ),
    ];
    return { objects, text, named, toRef, unreadTerms };
};

type Reader = ReturnType<typeof createReader>;

const readRange = (reader: Reader, shape: Term, warn: (message: string) => void, pathLabel: string): ParsedRange => {
    const classNode = reader.named(shape, sh('class'));
    const datatypeNode = reader.named(shape, sh('datatype'));
    const typed = classNode ?? datatypeNode;
    if (typed) {
        const datatypeId = datatypeIdOf(typed.value);
        if (datatypeId) {
            return { kind: 'datatype', datatypeId };
        }
        if (classNode) {
            return { kind: 'class', class: reader.toRef(classNode) };
        }
        warn(`"${pathLabel}": the datatype ${typed.value} has no ORKG equivalent, so the property is given no type`);
        return { kind: 'none' };
    }
    // `sh:node` names the shape of the values: its target class is their class
    const [valueShape] = reader.objects(shape, sh('node'));
    const valueClass = valueShape ? reader.named(valueShape, sh('targetClass')) : undefined;
    return valueClass ? { kind: 'class', class: reader.toRef(valueClass) } : { kind: 'none' };
};

const readPropertyShapes = (reader: Reader, node: Term, warn: (message: string) => void): ParsedPropertyShape[] => {
    const unread = new Set<string>();
    let complexPaths = 0;
    const read = reader.objects(node, sh('property')).flatMap((shape) => {
        const path = reader.named(shape, sh('path'));
        if (!path) {
            complexPaths += 1;
            return [];
        }
        reader.unreadTerms(shape).forEach((name) => unread.add(name));
        const pathRef = reader.toRef(path);
        // a file that does not label its properties may still name them on the shape
        const ref: ShaclRef = { ...pathRef, label: pathRef.label ?? reader.text(shape, sh('name')) };
        const property: ParsedPropertyShape = {
            path: ref,
            range: readRange(reader, shape, warn, ref.label ?? localName(ref.iri)),
            minCount: toCount(reader.text(shape, sh('minCount'))),
            maxCount: toCount(reader.text(shape, sh('maxCount'))),
            pattern: reader.text(shape, sh('pattern')) ?? '',
            minInclusive: reader.text(shape, sh('minInclusive')) ?? '',
            maxInclusive: reader.text(shape, sh('maxInclusive')) ?? '',
            placeholder: reader.text(shape, orkgp(PREDICATES.PLACEHOLDER)) ?? '',
            description: reader.text(shape, sh('description')) ?? '',
        };
        return [{ property, order: toOrder(reader.text(shape, sh('order'))) }];
    });
    if (complexPaths > 0) {
        warn(
            `${complexPaths === 1 ? 'A property' : `${complexPaths} properties`} whose path is not a single property (a sequence, an inverse, an alternative) ${complexPaths === 1 ? 'was' : 'were'} left out`,
        );
    }
    if (unread.size > 0) {
        warn(`Left out, as a template property has no place for them: ${[...unread].sort().map(prefixed).join(', ')}`);
    }
    // the sort is stable: the properties of one order, or of none, stay as the file lists them
    return sortBy(read, 'order').map(({ property }) => property);
};

const readShape = (reader: Reader, node: Term, position: number): ParsedShape => {
    const warnings: string[] = [];
    const warn = (message: string) => warnings.push(message);

    const targetClasses = reader.objects(node, sh('targetClass')).filter(isNamed);
    // a shape that is a class itself targets that class
    const isClass = reader.objects(node, rdf('type')).some((type) => type.equals(rdfs('Class')) || type.equals(owl('Class')));
    const targetNode = targetClasses[0] ?? (isClass && isNamed(node) ? node : undefined);
    if (targetClasses.length > 1) {
        warn(`The shape targets ${targetClasses.length} classes; a template describes one, so only the first is kept`);
    }
    const unread = reader.unreadTerms(node);
    if (unread.length > 0) {
        warn(`Left out, as a template has no place for them: ${unread.sort().map(prefixed).join(', ')}`);
    }
    const resources = (predicateId: string) => reader.objects(node, orkgp(predicateId)).filter(isNamed).map(reader.toRef);
    const closed = reader.text(node, sh('closed'));

    return {
        label: reader.text(node, rdfs('label'), sh('name')) ?? (isNamed(node) ? localName(node.value) : `Shape ${position + 1}`),
        description: reader.text(node, orkgp(PREDICATES.DESCRIPTION), sh('description'), rdfs('comment')) ?? '',
        formattedLabel: reader.text(node, orkgp(PREDICATES.TEMPLATE_LABEL_FORMAT)) ?? '',
        targetClass: targetNode ? reader.toRef(targetNode) : null,
        researchFields: resources(PREDICATES.TEMPLATE_OF_RESEARCH_FIELD),
        researchProblems: resources(PREDICATES.TEMPLATE_OF_RESEARCH_PROBLEM),
        isClosed: closed === 'true' || closed === '1',
        properties: readPropertyShapes(reader, node, warn),
        warnings,
    };
};

/** The node shapes of the graph, in the order the file first mentions them. A shape need not be typed: having properties or a target class makes it one. */
const findNodeShapes = (quads: Quad[], store: Store): Term[] => {
    // a value shape given inline is described by the property it belongs to, not as a template of its own
    const inlineShapes = new Set(
        store
            .getObjects(null, sh('node'), null)
            .filter((object) => object.termType === 'BlankNode')
            .map((object) => object.value),
    );
    const seen = new Set<string>();
    const shapes: Term[] = [];
    quads.forEach(({ subject, predicate, object }) => {
        const isShape =
            (predicate.equals(rdf('type')) && object.equals(sh('NodeShape'))) ||
            predicate.equals(sh('property')) ||
            predicate.equals(sh('targetClass'));
        if (!isShape || seen.has(subject.value) || (subject.termType === 'BlankNode' && inlineShapes.has(subject.value))) {
            return;
        }
        seen.add(subject.value);
        shapes.push(subject);
    });
    return shapes;
};

/**
 * Reads the node shapes of an RDF file (Turtle, N-Triples, TriG, N-Quads) as templates-to-be. Pure and
 * synchronous: it only says what the file holds. Matching its classes and properties against the
 * ORKG is `resolveShapes`.
 *
 * It reads what `convertTemplatesToShacl` writes, the `.n3` files of earlier exports included, and
 * the plain SHACL of other tools: a shape without `rdf:type`, a label given as `sh:name`, a class
 * given through `sh:node`, a shape that is its own target class. A constraint a template cannot
 * hold is left out and named in the shape's `warnings`.
 *
 * @throws when the text is not valid RDF
 */
export const parseShacl = (text: string): ParsedShape[] => {
    let quads: Quad[];
    try {
        quads = new Parser().parse(text);
    } catch (error) {
        throw new Error(`The file is not valid RDF. ${error instanceof Error ? error.message : ''}`.trim());
    }
    const store = new Store(quads);
    const reader = createReader(store);
    return findNodeShapes(quads, store).map((node, index) => readShape(reader, node, index));
};
