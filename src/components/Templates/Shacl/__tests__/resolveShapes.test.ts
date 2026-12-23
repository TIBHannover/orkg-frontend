import { omit } from 'lodash';
import { describe, expect, it, vi } from 'vitest';

import { PREFIXES } from '@/components/Templates/Shacl/__tests__/fixtures';
import { parseShacl } from '@/components/Templates/Shacl/helpers/parseShacl';
import { type LookupEntity, resolveShapes, type ShaclLookups, shapeStatus } from '@/components/Templates/Shacl/helpers/resolveShapes';
import { convertTemplatesToShacl, serializeShacl } from '@/components/Templates/Shacl/helpers/shaclExport';
import { collectPendingEntities, isPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { DATATYPE_CLASS_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { SYSTEM_CLASS_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import { createEmptyPropertyShapeDraft, createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import { CLASSES, ENTITIES, PREDICATES } from '@/constants/graphSettings';

type Graph = {
    classes?: LookupEntity[];
    predicates?: LookupEntity[];
    /** IRI → id of the property declared the same as it. */
    sameAs?: Record<string, string>;
    resources?: (LookupEntity & { classes: string[] })[];
    /** Class id → the template describing it. */
    templates?: Record<string, LookupEntity>;
};

/** An ORKG that only holds what the test gives it; every lookup is a spy. */
const orkg = ({ classes = [], predicates = [], sameAs = {}, resources = [], templates = {} }: Graph = {}) =>
    ({
        classById: vi.fn(async (id: string) => classes.find((item) => item.id === id) ?? null),
        classByUri: vi.fn(async (uri: string) => classes.find((item) => item.uri === uri) ?? null),
        predicateById: vi.fn(async (id: string) => predicates.find((item) => item.id === id) ?? null),
        predicateByUri: vi.fn(async (uri: string) => predicates.find((item) => item.id === sameAs[uri]) ?? null),
        predicateByLabel: vi.fn(async (label: string) => predicates.find((item) => item.label === label) ?? null),
        resourceById: vi.fn(async (id: string) => resources.find((item) => item.id === id) ?? null),
        templateByClass: vi.fn(async (classId: string) => templates[classId] ?? null),
    }) satisfies ShaclLookups;

const resolve = (body: string, lookups: ShaclLookups = orkg(), isCurationAllowed = false) =>
    resolveShapes(parseShacl(`${PREFIXES}${body}`), lookups, { isCurationAllowed });

describe('resolveShapes', () => {
    it('uses the classes and properties the ORKG has under the ids and labels of the file', async () => {
        const [shape] = await resolve(
            `orkgr:R1 a sh:NodeShape ; rdfs:label "Measurement" ; sh:targetClass orkgc:C1 ;
                sh:property [ sh:path orkgp:P1 ; sh:datatype xsd:decimal ; sh:minInclusive 0 ] ;
                sh:property [ sh:path orkgp:P2 ; sh:class orkgc:C2 ] .
             orkgc:C1 rdfs:label "measurement" . orkgc:C2 rdfs:label "Unit" .
             orkgp:P1 rdfs:label "value" . orkgp:P2 rdfs:label "unit" .`,
            orkg({
                classes: [
                    { id: 'C1', label: 'Measurement' },
                    { id: 'C2', label: 'Unit', uri: 'http://example.org/Unit' },
                ],
                predicates: [
                    { id: 'P1', label: 'value' },
                    { id: 'P2', label: 'unit' },
                ],
            }),
        );

        expect(shapeStatus(shape)).toBe('new');
        expect(shape.problems).toEqual([]);
        expect(shape.draft).toMatchObject({
            isNew: true,
            label: 'Measurement',
            targetClass: { id: 'C1', label: 'Measurement', _class: ENTITIES.CLASS },
            properties: [
                { path: { id: 'P1', label: 'value' }, range: { kind: 'datatype', datatype: { id: CLASSES.DECIMAL } }, minInclusive: '0' },
                { path: { id: 'P2', label: 'unit' }, range: { kind: 'class', class: { id: 'C2', uri: 'http://example.org/Unit' } } },
            ],
        });
        expect(collectPendingEntities([shape.draft])).toEqual([]);
    });

    it('does not trust an id that leads to another class: files travel between ORKG instances', async () => {
        const [shape] = await resolve(
            `orkgr:R1 a sh:NodeShape ; rdfs:label "Dataset" ; sh:targetClass orkgc:C1 ; sh:property [ sh:path orkgp:P1 ] .
             orkgc:C1 rdfs:label "Dataset" . orkgp:P1 rdfs:label "size" .`,
            orkg({ classes: [{ id: 'C1', label: 'Something else' }], predicates: [{ id: 'P1', label: 'colour' }] }),
        );

        expect(shape.draft.targetClass).toMatchObject({ label: 'Dataset', pending: { kind: 'class' } });
        expect(shape.draft.properties[0].path).toMatchObject({ label: 'size', pending: { kind: 'predicate' } });
    });

    it('trusts the ids the ORKG itself relies on, whatever the file calls them', async () => {
        const lookups = orkg({
            classes: [{ id: CLASSES.PROBLEM, label: 'Problem' }],
            predicates: [{ id: PREDICATES.DESCRIPTION, label: 'description' }],
        });
        const [shape] = await resolve(
            `ex:S a sh:NodeShape ; sh:targetClass ex:C ;
                sh:property [ sh:path orkgp:${PREDICATES.DESCRIPTION} ; sh:class orkgc:${CLASSES.PROBLEM} ] ;
                sh:property [ sh:path ex:about ; sh:class orkgc:${CLASSES.RESOURCE} ] .
             orkgc:${CLASSES.PROBLEM} rdfs:label "Research problem" .
             orkgp:${PREDICATES.DESCRIPTION} rdfs:label "Beschreibung" .`,
            lookups,
        );

        expect(shape.draft.properties[0].path).toEqual({ id: PREDICATES.DESCRIPTION, label: 'description', _class: ENTITIES.PREDICATE });
        expect(shape.draft.properties[0].range).toMatchObject({ kind: 'class', class: { id: CLASSES.PROBLEM, label: 'Problem' } });
        // "Resource" has no class record, and is not created for that
        expect(shape.draft.properties[1].range).toEqual({
            kind: 'class',
            class: { id: CLASSES.RESOURCE, label: CLASSES.RESOURCE, _class: ENTITIES.CLASS },
        });
    });

    it('finds a class of another vocabulary by its IRI or its owl:equivalentClass, and a property by sameAs or its exact label', async () => {
        const [shape] = await resolve(
            `ex:S a sh:NodeShape ; sh:targetClass ex:Person ;
                sh:property [ sh:path ex:knows ; sh:class orkgc:C77 ] ;
                sh:property [ sh:path ex:name ; sh:name "full name" ] .
             orkgc:C77 rdfs:label "Agent" ; owl:equivalentClass ex:Agent .`,
            orkg({
                classes: [
                    { id: 'C5', label: 'Person', uri: 'http://example.org/Person' },
                    { id: 'C6', label: 'Agent', uri: 'http://example.org/Agent' },
                ],
                predicates: [
                    { id: 'P5', label: 'is acquainted with' },
                    { id: 'P6', label: 'full name' },
                ],
                sameAs: { 'http://example.org/knows': 'P5' },
            }),
        );

        expect(shape.draft.targetClass?.id).toBe('C5');
        expect(shape.draft.properties.map((property) => property.path?.id)).toEqual(['P5', 'P6']);
        expect(shape.draft.properties[0].range).toMatchObject({ kind: 'class', class: { id: 'C6' } });
    });

    it('makes what the ORKG does not have a pending entity, one per class and per property label across the file', async () => {
        const shapes = await resolve(
            `ex:A a sh:NodeShape ; rdfs:label "A" ; sh:targetClass ex:Sample ;
                sh:property [ sh:path ex:weight ; sh:class ex:Quantity ] .
             ex:B a sh:NodeShape ; rdfs:label "B" ; sh:targetClass ex:Quantity ;
                sh:property [ sh:path ex:weight ] ;
                sh:property [ sh:path <http://other.org/Weight> ; sh:name "weight" ] ;
                sh:property [ sh:path ex:unit ] .
             ex:Quantity rdfs:label "Quantity" .`,
        );
        const [first, second] = shapes.map((shape) => shape.draft);

        expect(first.targetClass).toMatchObject({ label: 'Sample', uri: 'http://example.org/Sample', pending: { kind: 'class' } });
        // the same object, so a save creates the class once and every use follows it
        expect(first.properties[0].range).toEqual({ kind: 'class', class: second.targetClass });
        expect(second.properties[0].path).toBe(first.properties[0].path);
        expect(isPendingRef(second.properties[0].path)).toBe(true);
        expect(second.properties[0].path?.pending?.uri).toBe('http://example.org/weight');
        // two IRIs under one label are one property, and a template holds it once
        expect(second.properties.map((property) => property.path?.label)).toEqual(['weight', 'unit']);
        expect(shapes[1].warnings).toEqual(['"weight" is described more than once; only its first description is kept']);
        expect(collectPendingEntities([first, second]).map((entity) => entity.label)).toEqual(['Sample', 'weight', 'Quantity', 'unit']);
    });

    it('gives a shape without a target class a class of its own', async () => {
        const [shape] = await resolve('ex:S a sh:NodeShape ; rdfs:label "Reading" ; sh:property [ sh:path ex:p ] .');

        expect(shape.draft.targetClass).toMatchObject({ label: 'Reading [C]', pending: { kind: 'class' } });
        expect(shape.problems).toEqual([]);
    });

    it('answers the template a class already has, and such a shape is not to be imported', async () => {
        const [existing, fresh] = await resolve(
            `ex:A a sh:NodeShape ; sh:targetClass orkgc:C1 ; sh:property [ sh:path ex:p ] .
             ex:B a sh:NodeShape ; sh:targetClass orkgc:C2 ; sh:property [ sh:path ex:p ] .`,
            orkg({
                classes: [
                    { id: 'C1', label: 'One' },
                    { id: 'C2', label: 'Two' },
                ],
                templates: { C1: { id: 'R100', label: 'Template of One' } },
            }),
        );

        expect(existing.existingTemplate).toEqual({ id: 'R100', label: 'Template of One', _class: ENTITIES.RESOURCE });
        expect(shapeStatus(existing)).toBe('existing');
        expect(fresh.existingTemplate).toBeNull();
        expect(shapeStatus(fresh)).toBe('new');
    });

    it('lets only the first shape of a file describe a class', async () => {
        const [first, second] = await resolve(
            `ex:A a sh:NodeShape ; sh:targetClass ex:C ; sh:property [ sh:path ex:p ] .
             ex:B a sh:NodeShape ; sh:targetClass ex:C ; sh:property [ sh:path ex:q ] .`,
        );

        expect(first.problems).toEqual([]);
        expect(second.problems).toEqual(['Another shape of this file already describes this class, and a class has one template']);
        expect(shapeStatus(second)).toBe('invalid');
    });

    it('names what keeps a shape from being a template', async () => {
        const classes = [{ id: CLASSES.PROBLEM, label: 'Problem' }];
        const body = `
            ex:Empty a sh:NodeShape ; sh:targetClass ex:E .
            ex:Literal a sh:NodeShape ; sh:targetClass xsd:string ; sh:property [ sh:path ex:p ] .
            ex:System a sh:NodeShape ; sh:targetClass orkgc:${CLASSES.PROBLEM} ; sh:property [ sh:path ex:p ] .
            ex:Bounds a sh:NodeShape ; sh:targetClass ex:B ;
                sh:property [ sh:path ex:count ; sh:minCount 3 ; sh:maxCount 1 ; sh:datatype xsd:integer ; sh:minInclusive 9 ; sh:maxInclusive 1 ] .`;
        const [empty, literal, system, bounds] = await resolve(body, orkg({ classes }));

        expect(empty.problems).toEqual(['The shape has no property that a template can hold']);
        // a datatype is never created as a class, nor given a template
        expect(literal.draft.targetClass?.id).toBe(CLASSES.STRING);
        expect(literal.problems).toEqual([DATATYPE_CLASS_MESSAGE]);
        expect(system.problems).toEqual([SYSTEM_CLASS_MESSAGE]);
        expect(bounds.problems).toEqual([
            '"count": The minimum occurrence is greater than the maximum',
            '"count": The minimum value is greater than the maximum',
        ]);

        const [, , asCurator] = await resolve(body, orkg({ classes }), true);
        expect(asCurator.problems).toEqual([]);
    });

    it('points the label format at the properties the shapes ended on', async () => {
        const [shape] = await resolve(
            `orkgr:R1 a sh:NodeShape ; sh:targetClass ex:C ; orkgp:TemplateLabelFormat "{P1} in {unit} ({P9})" ;
                sh:property [ sh:path orkgp:P1 ] ; sh:property [ sh:path ex:unit ] .
             orkgp:P1 rdfs:label "value" .`,
            orkg({ predicates: [{ id: 'P400', label: 'value' }] }),
        );
        const [value, unit] = shape.draft.properties.map((property) => property.path?.id);

        expect(value).toBe('P400');
        expect(shape.draft).toMatchObject({ hasLabelFormat: true, formattedLabel: `{P400} in {${unit}} ({P9})` });
    });

    it('keeps the research fields and problems the ORKG has, and leaves the others out with a warning', async () => {
        const [shape] = await resolve(
            `ex:S a sh:NodeShape ; sh:targetClass ex:C ; sh:property [ sh:path ex:p ] ;
                orkgp:TemplateOfResearchField orkgr:R11 , orkgr:R404 , ex:Field ;
                orkgp:TemplateOfResearchProblem orkgr:R12 , orkgr:R13 .
             orkgr:R11 rdfs:label "Science" . orkgr:R404 rdfs:label "Gone" .
             orkgr:R12 rdfs:label "Measuring" . orkgr:R13 rdfs:label "Weighing" .`,
            orkg({
                resources: [
                    { id: 'R11', label: 'Science', classes: [CLASSES.RESEARCH_FIELD] },
                    // on this ORKG the id is another problem, and R13 is no problem at all
                    { id: 'R12', label: 'Counting', classes: [CLASSES.PROBLEM] },
                    { id: 'R13', label: 'Weighing', classes: ['C1'] },
                ],
            }),
        );

        expect(shape.draft.relations).toEqual({ researchFields: [{ id: 'R11', label: 'Science', _class: ENTITIES.RESOURCE }], researchProblems: [] });
        expect(shape.warnings).toEqual([
            'The research field "Gone" was not found in the ORKG and is left out',
            'The research field "Field" was not found in the ORKG and is left out',
            'The research problem "Measuring" was not found in the ORKG and is left out',
            'The research problem "Weighing" was not found in the ORKG and is left out',
        ]);
    });

    it('asks the ORKG once about what several shapes share', async () => {
        const lookups = orkg({ classes: [{ id: 'C1', label: 'One' }], predicates: [{ id: 'P1', label: 'p' }] });
        await resolve(
            `ex:A a sh:NodeShape ; sh:targetClass ex:A1 ; sh:property [ sh:path orkgp:P1 ; sh:class orkgc:C1 ] , [ sh:path ex:q ; sh:class orkgc:C1 ] .
             ex:B a sh:NodeShape ; sh:targetClass ex:B1 ; sh:property [ sh:path orkgp:P1 ; sh:class orkgc:C1 ] , [ sh:path ex:q ] .`,
            lookups,
        );

        expect(lookups.classById).toHaveBeenCalledTimes(1);
        expect(lookups.predicateById).toHaveBeenCalledTimes(1);
        expect(lookups.predicateByLabel).toHaveBeenCalledTimes(1);
    });

    it('rejects when the ORKG could not be asked, instead of taking what it has for new', async () => {
        const lookups = { ...orkg(), classByUri: vi.fn(async () => Promise.reject(new Error('Network down'))) };

        await expect(resolve('ex:S a sh:NodeShape ; sh:targetClass ex:C ; sh:property [ sh:path ex:p ] .', lookups)).rejects.toThrow('Network down');
    });
});

describe('an exported file, imported again', () => {
    const exported = (): TemplateDraft[] => {
        const unit = { id: 'C2', label: 'Unit', _class: ENTITIES.CLASS, uri: 'http://example.org/Unit' } as const;
        const measurement: TemplateDraft = {
            ...createEmptyTemplateDraft({ label: 'Measurement', targetClass: { id: 'C1', label: 'Measurement', _class: ENTITIES.CLASS, uri: null } }),
            id: 'R1',
            isNew: false,
            description: 'A measured value',
            isClosed: true,
            hasLabelFormat: true,
            formattedLabel: '{P1} {P2}',
            relations: {
                researchFields: [{ id: 'R11', label: 'Science', _class: ENTITIES.RESOURCE }],
                researchProblems: [{ id: 'R12', label: 'Measuring', _class: ENTITIES.RESOURCE }],
            },
            properties: [
                createEmptyPropertyShapeDraft({
                    path: { id: 'P1', label: 'value', _class: ENTITIES.PREDICATE },
                    range: { kind: 'datatype', datatype: { id: CLASSES.INTEGER, label: CLASSES.INTEGER } },
                    minCount: 1,
                    maxCount: 1,
                    minInclusive: '0',
                    maxInclusive: '100',
                    placeholder: 'Enter a number',
                    description: 'The number',
                }),
                createEmptyPropertyShapeDraft({
                    path: { id: 'P2', label: 'unit', _class: ENTITIES.PREDICATE },
                    range: { kind: 'class', class: unit },
                    minCount: null,
                }),
                createEmptyPropertyShapeDraft({
                    path: { id: 'P3', label: 'note', _class: ENTITIES.PREDICATE },
                    range: { kind: 'datatype', datatype: { id: CLASSES.STRING, label: CLASSES.STRING } },
                    minCount: 0,
                    maxCount: 3,
                    pattern: '^[a-z]+$',
                }),
                createEmptyPropertyShapeDraft({ path: { id: 'P4', label: 'anything', _class: ENTITIES.PREDICATE }, minCount: null }),
            ],
        };
        const unitTemplate: TemplateDraft = {
            ...createEmptyTemplateDraft({ label: 'Unit', targetClass: unit }),
            id: 'R2',
            isNew: false,
            properties: [
                createEmptyPropertyShapeDraft({
                    path: { id: 'P5', label: 'symbol', _class: ENTITIES.PREDICATE },
                    range: { kind: 'datatype', datatype: { id: CLASSES.STRING, label: CLASSES.STRING } },
                }),
            ],
        };
        return [measurement, unitTemplate];
    };

    /** What a draft says, without the ids and keys each run makes up. */
    const content = ({ label, description, targetClass, relations, isClosed, hasLabelFormat, formattedLabel, properties }: TemplateDraft) => ({
        label,
        description,
        targetClass,
        relations,
        isClosed,
        hasLabelFormat,
        formattedLabel,
        properties: properties.map((property) => omit(property, 'key')),
    });

    const knowing = (drafts: TemplateDraft[]) =>
        orkg({
            classes: drafts.flatMap((draft) => (draft.targetClass ? [draft.targetClass] : [])),
            predicates: drafts.flatMap((draft) => draft.properties.flatMap((property) => (property.path ? [property.path] : []))),
            resources: [
                { id: 'R11', label: 'Science', classes: [CLASSES.RESEARCH_FIELD] },
                { id: 'R12', label: 'Measuring', classes: [CLASSES.PROBLEM] },
            ],
        });

    it('comes back as the same templates on the ORKG it was exported from', async () => {
        const drafts = exported();
        const text = await serializeShacl(convertTemplatesToShacl(drafts));
        const shapes = await resolveShapes(parseShacl(text), knowing(drafts), { isCurationAllowed: false });

        expect(shapes.map((shape) => shape.warnings)).toEqual([[], []]);
        expect(shapes.map((shape) => shape.problems)).toEqual([[], []]);
        expect(shapes.map((shape) => content(shape.draft))).toEqual(drafts.map(content));
    });

    it('creates on an empty ORKG the classes and properties it names, once each', async () => {
        const drafts = exported();
        const text = await serializeShacl(convertTemplatesToShacl(drafts));
        const shapes = await resolveShapes(parseShacl(text), orkg(), { isCurationAllowed: false });
        const pending = collectPendingEntities(shapes.map((shape) => shape.draft));

        expect(shapes.map(shapeStatus)).toEqual(['new', 'new']);
        expect(pending.map((entity) => `${entity.pending.kind} ${entity.label}`)).toEqual([
            'class Measurement',
            'predicate value',
            'predicate unit',
            'class Unit',
            'predicate note',
            'predicate anything',
            'predicate symbol',
        ]);
        // the class the first template points at is the one the second describes
        expect(shapes[0].draft.properties[1].range).toEqual({ kind: 'class', class: shapes[1].draft.targetClass });
        expect(shapes[1].draft.targetClass?.uri).toBe('http://example.org/Unit');
        // the label format follows the new properties
        const [value, unit] = shapes[0].draft.properties.map((property) => property.path?.id);
        expect(shapes[0].draft.formattedLabel).toBe(`{${value}} {${unit}}`);
    });
});
