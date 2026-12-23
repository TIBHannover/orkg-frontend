import { DataFactory, type NamedNode, type Quad_Object, type Quad_Subject, Store, Writer } from 'n3';

import { orkgc, orkgp, orkgr, owl, rdf, rdfs, sh, xsd } from '@/components/Templates/Shacl/helpers/terms';
import { NAMESPACES, xsdIriOf } from '@/components/Templates/Shacl/helpers/vocabulary';
import { isNumberRange, isStringRange } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { EntityRef, PropertyRange, PropertyShapeDraft, TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { CLASSES, PREDICATES } from '@/constants/graphSettings';

const { namedNode, literal, blankNode, quad } = DataFactory;

const integer = (value: number) => literal(value.toString(), xsd('integer'));

/** `sh:minInclusive` and `sh:maxInclusive` carry the datatype of the values they bound. */
const boundDatatype = (range: PropertyRange): NamedNode => {
    const iri = range.kind === 'datatype' ? xsdIriOf(range.datatype.id) : null;
    return iri ? namedNode(iri) : xsd('decimal');
};

const RELATIONS = [
    { key: 'researchFields', predicateId: PREDICATES.TEMPLATE_OF_RESEARCH_FIELD, classId: CLASSES.RESEARCH_FIELD },
    { key: 'researchProblems', predicateId: PREDICATES.TEMPLATE_OF_RESEARCH_PROBLEM, classId: CLASSES.PROBLEM },
] as const;

/**
 * The drafts as SHACL node shapes and property shapes. New (unsaved) templates, classes and
 * properties are written under their temporary ids.
 *
 * What is plain SHACL: target class, closedness, and per property its path, cardinality, datatype
 * (as XSD) or class, pattern, inclusive bounds, order and description. What SHACL has no term for
 * is written with ORKG predicates: the description and the label format of a template, its research
 * fields and problems, and the placeholder of a property. Every ORKG entity is given its label, and
 * a class its `owl:equivalentClass`, so that an import can find or create it on another ORKG.
 */
export const convertTemplatesToShacl = (templates: TemplateDraft[]): Store => {
    const store = new Store();
    const add = (subject: Quad_Subject, predicate: NamedNode, object: Quad_Object) => store.addQuad(quad(subject, predicate, object));

    const addList = (items: Quad_Object[]): Quad_Object => {
        const nodes = items.map(() => blankNode());
        items.forEach((item, index) => {
            add(nodes[index], rdf('first'), item);
            add(nodes[index], rdf('rest'), nodes[index + 1] ?? rdf('nil'));
        });
        return nodes[0] ?? rdf('nil');
    };

    const addClass = (ref: EntityRef): NamedNode => {
        const node = orkgc(ref.id);
        add(node, rdfs('label'), literal(ref.label));
        if (ref.uri) {
            add(node, owl('equivalentClass'), namedNode(ref.uri));
        }
        return node;
    };

    const addRange = (shape: Quad_Subject, range: PropertyRange) => {
        if (range.kind === 'class') {
            add(shape, sh('class'), addClass(range.class));
        }
        if (range.kind === 'datatype') {
            const iri = xsdIriOf(range.datatype.id);
            // every ORKG literal class has an XSD name; one that had none would still be exported, as the class it is
            add(shape, sh('datatype'), iri ? namedNode(iri) : addClass(range.datatype));
        }
    };

    const addPropertyShape = (node: Quad_Subject, property: PropertyShapeDraft, order: number) => {
        if (!property.path) {
            return;
        }
        const shape = blankNode();
        const path = orkgp(property.path.id);
        add(node, sh('property'), shape);
        add(shape, rdf('type'), sh('PropertyShape'));
        add(shape, sh('path'), path);
        add(path, rdfs('label'), literal(property.path.label));
        add(shape, sh('order'), integer(order));
        if (property.minCount !== null) {
            add(shape, sh('minCount'), integer(property.minCount));
        }
        if (property.maxCount !== null) {
            add(shape, sh('maxCount'), integer(property.maxCount));
        }
        addRange(shape, property.range);
        // like a save, an export only carries the rules the range uses
        if (isStringRange(property.range) && property.pattern) {
            add(shape, sh('pattern'), literal(property.pattern));
        }
        if (isNumberRange(property.range)) {
            if (property.minInclusive !== '') {
                add(shape, sh('minInclusive'), literal(property.minInclusive, boundDatatype(property.range)));
            }
            if (property.maxInclusive !== '') {
                add(shape, sh('maxInclusive'), literal(property.maxInclusive, boundDatatype(property.range)));
            }
        }
        if (property.description) {
            add(shape, sh('description'), literal(property.description));
        }
        if (property.placeholder) {
            add(shape, orkgp(PREDICATES.PLACEHOLDER), literal(property.placeholder));
        }
    };

    templates.forEach((template) => {
        const node = orkgr(template.id);
        add(node, rdf('type'), sh('NodeShape'));
        add(node, rdfs('label'), literal(template.label));
        if (template.description) {
            add(node, orkgp(PREDICATES.DESCRIPTION), literal(template.description));
        }
        if (template.targetClass) {
            add(node, sh('targetClass'), addClass(template.targetClass));
        }
        add(node, sh('closed'), literal(template.isClosed.toString(), xsd('boolean')));
        if (template.isClosed) {
            // every ORKG resource has a type and a label: a closed shape that did not ignore them would reject them all
            add(node, sh('ignoredProperties'), addList([rdf('type'), rdfs('label')]));
        }
        if (template.hasLabelFormat && template.formattedLabel) {
            add(node, orkgp(PREDICATES.TEMPLATE_LABEL_FORMAT), literal(template.formattedLabel));
        }
        RELATIONS.forEach(({ key, predicateId, classId }) => {
            template.relations[key].forEach((resource) => {
                add(node, orkgp(predicateId), orkgr(resource.id));
                add(orkgr(resource.id), rdf('type'), orkgc(classId));
                add(orkgr(resource.id), rdfs('label'), literal(resource.label));
            });
        });
        template.properties.forEach((property, index) => addPropertyShape(node, property, index));
    });
    return store;
};

/**
 * The graph as Turtle with prefixes, the node shapes first. A blank node (a property shape, a list)
 * is written inside the statement that points at it, so a shape reads as one block.
 */
export const serializeShacl = (store: Store): Promise<string> =>
    new Promise((resolve, reject) => {
        const writer = new Writer({ prefixes: NAMESPACES });
        const graph = new Store(store.getQuads(null, null, null, null));
        const lists = graph.extractLists({ remove: true });

        const inline = (object: Quad_Object): Quad_Object => {
            if (object.termType !== 'BlankNode') {
                return object;
            }
            const list = lists[object.value];
            if (list) {
                // the typings say `list` answers an array; it answers one term, like `blank`
                return writer.list(list.map((item) => inline(item as Quad_Object))) as unknown as Quad_Object;
            }
            return writer.blank(graph.getQuads(object, null, null, null).map((item) => ({ predicate: item.predicate, object: inline(item.object) })));
        };

        const nested = new Set(
            graph
                .getObjects(null, null, null)
                .filter((object) => object.termType === 'BlankNode')
                .map((object) => object.value),
        );
        const subjects = graph.getSubjects(null, null, null).filter((subject) => subject.termType !== 'BlankNode' || !nested.has(subject.value));
        const isNodeShape = (subject: Quad_Subject) => graph.countQuads(subject, rdf('type'), sh('NodeShape'), null) > 0;

        [...subjects.filter(isNodeShape), ...subjects.filter((subject) => !isNodeShape(subject))].forEach((subject) => {
            graph.getQuads(subject, null, null, null).forEach((item) => writer.addQuad(item.subject, item.predicate, inline(item.object)));
        });
        writer.end((error, result) => {
            if (error) {
                reject(error);
            } else {
                resolve(result);
            }
        });
    });
