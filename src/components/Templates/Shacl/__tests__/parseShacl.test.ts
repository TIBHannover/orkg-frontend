import { describe, expect, it } from 'vitest';

import { PREFIXES } from '@/components/Templates/Shacl/__tests__/fixtures';
import { parseShacl } from '@/components/Templates/Shacl/helpers/parseShacl';
import { CLASSES } from '@/constants/graphSettings';

const parse = (body: string) => parseShacl(`${PREFIXES}${body}`);

describe('parseShacl', () => {
    it('reads a node shape with everything an export writes', () => {
        const [shape, ...others] = parse(`
            orkgr:R1 a sh:NodeShape ;
                rdfs:label "Measurement" ;
                orkgp:description "A measured value" ;
                orkgp:TemplateLabelFormat "{P1} {P2}" ;
                orkgp:TemplateOfResearchField orkgr:R11 ;
                orkgp:TemplateOfResearchProblem orkgr:R12 ;
                sh:targetClass orkgc:C1 ;
                sh:closed true ;
                sh:property [
                    a sh:PropertyShape ;
                    sh:path orkgp:P1 ;
                    sh:order 0 ;
                    sh:minCount 1 ;
                    sh:maxCount 2 ;
                    sh:datatype xsd:integer ;
                    sh:minInclusive 0 ;
                    sh:maxInclusive 10 ;
                    sh:description "The number" ;
                    orkgp:placeholder "Enter a number"
                ] , [
                    sh:path orkgp:P2 ;
                    sh:order 1 ;
                    sh:class orkgc:C2
                ] .
            orkgc:C1 rdfs:label "Measurement class" ; owl:equivalentClass ex:Measurement .
            orkgc:C2 rdfs:label "Unit" .
            orkgp:P1 rdfs:label "value" .
            orkgp:P2 rdfs:label "unit" .
            orkgr:R11 rdfs:label "Science" .
            orkgr:R12 rdfs:label "Measuring" .
        `);

        expect(others).toEqual([]);
        expect(shape).toEqual({
            label: 'Measurement',
            description: 'A measured value',
            formattedLabel: '{P1} {P2}',
            targetClass: { iri: 'http://orkg.org/orkg/class/C1', label: 'Measurement class', uri: 'http://example.org/Measurement' },
            researchFields: [{ iri: 'http://orkg.org/orkg/resource/R11', label: 'Science', uri: null }],
            researchProblems: [{ iri: 'http://orkg.org/orkg/resource/R12', label: 'Measuring', uri: null }],
            isClosed: true,
            properties: [
                {
                    path: { iri: 'http://orkg.org/orkg/predicate/P1', label: 'value', uri: null },
                    range: { kind: 'datatype', datatypeId: CLASSES.INTEGER },
                    minCount: 1,
                    maxCount: 2,
                    pattern: '',
                    minInclusive: '0',
                    maxInclusive: '10',
                    placeholder: 'Enter a number',
                    description: 'The number',
                },
                {
                    path: { iri: 'http://orkg.org/orkg/predicate/P2', label: 'unit', uri: null },
                    range: { kind: 'class', class: { iri: 'http://orkg.org/orkg/class/C2', label: 'Unit', uri: null } },
                    minCount: null,
                    maxCount: null,
                    pattern: '',
                    minInclusive: '',
                    maxInclusive: '',
                    placeholder: '',
                    description: '',
                },
            ],
            warnings: [],
        });
    });

    it('orders the properties by sh:order as numbers, the ones without an order last', () => {
        const orders = [10, 2, 1, 11, 0, 3, 4, 5, 6, 7, 8, 9];
        const [shape] = parse(`
            ex:S a sh:NodeShape ; sh:targetClass ex:C ;
                sh:property [ sh:path ex:unordered ] ;
                ${orders.map((order) => `sh:property [ sh:path ex:p${order} ; sh:order ${order} ]`).join(' ;\n')} .
        `);

        expect(shape.properties.map((property) => property.path.iri.replace('http://example.org/', ''))).toEqual([
            ...[...orders].sort((left, right) => left - right).map((order) => `p${order}`),
            'unordered',
        ]);
    });

    it('lists the shapes in the order of the file', () => {
        const shapes = parse(`
            ex:Zebra a sh:NodeShape ; sh:targetClass ex:Z .
            ex:Apple a sh:NodeShape ; sh:targetClass ex:A .
            ex:Mango a sh:NodeShape ; sh:targetClass ex:M .
        `);

        expect(shapes.map((shape) => shape.label)).toEqual(['Zebra', 'Apple', 'Mango']);
    });

    it('reads a datatype named by its ORKG class, as the .n3 exports wrote it', () => {
        const [shape] = parse(`
            orkgr:R1 a sh:NodeShape ; sh:targetClass orkgc:C1 ;
                sh:property [ sh:path orkgp:P1 ; sh:datatype orkgc:String ; sh:pattern "^a$" ] .
            orkgc:String rdfs:label "String" .
        `);

        expect(shape.properties[0].range).toEqual({ kind: 'datatype', datatypeId: CLASSES.STRING });
        expect(shape.properties[0].pattern).toBe('^a$');
        expect(shape.warnings).toEqual([]);
    });

    it('reads plain SHACL of other tools: an untyped shape, sh:name, sh:node and a shape that is its own class', () => {
        const shapes = parse(`
            ex:PersonShape sh:targetClass ex:Person ;
                sh:name "Person"@en ;
                sh:property [ sh:path ex:name ; sh:name "name" ; sh:datatype xsd:string ] ;
                sh:property [ sh:path ex:address ; sh:node ex:AddressShape ] .
            ex:AddressShape a sh:NodeShape ; sh:targetClass ex:Address ;
                sh:property [ sh:path ex:city ; sh:datatype xsd:string ] .
            ex:Address rdfs:label "Address" .
            ex:Country a rdfs:Class , sh:NodeShape ; rdfs:label "Country" ;
                sh:property [ sh:path ex:code ; sh:datatype xsd:string ] .
        `);

        expect(shapes.map((shape) => shape.label)).toEqual(['Person', 'AddressShape', 'Country']);
        const [person, , country] = shapes;
        expect(person.properties[0].path.label).toBe('name');
        expect(person.properties[1].range).toEqual({ kind: 'class', class: { iri: 'http://example.org/Address', label: 'Address', uri: null } });
        expect(country.targetClass).toEqual({ iri: 'http://example.org/Country', label: 'Country', uri: null });
    });

    it('prefers the label without a language, then the English one', () => {
        const [first, second] = parse(`
            ex:A a sh:NodeShape ; rdfs:label "Messung"@de , "Measurement"@en .
            ex:B a sh:NodeShape ; rdfs:label "Messung"@de , "Plain" , "Measurement"@en .
        `);

        expect(first.label).toBe('Measurement');
        expect(second.label).toBe('Plain');
    });

    it('leaves out what a template cannot hold, and says so', () => {
        const [shape] = parse(`
            ex:S a sh:NodeShape ; sh:targetClass ex:C , ex:D ; sh:targetNode ex:thing ;
                sh:property [ sh:path [ sh:inversePath ex:parent ] ; sh:minCount 1 ] ;
                sh:property [ sh:path ex:kind ; sh:in ( "a" "b" ) ; sh:minLength 2 ] ;
                sh:property [ sh:path ex:text ; sh:datatype <http://www.w3.org/1999/02/22-rdf-syntax-ns#langString> ] .
        `);

        expect(shape.targetClass?.iri).toBe('http://example.org/C');
        expect(shape.properties.map((property) => property.path.iri)).toEqual(['http://example.org/kind', 'http://example.org/text']);
        expect(shape.properties[1].range).toEqual({ kind: 'none' });
        expect(shape.warnings).toEqual([
            'The shape targets 2 classes; a template describes one, so only the first is kept',
            'Left out, as a template has no place for them: sh:targetNode',
            '"text": the datatype http://www.w3.org/1999/02/22-rdf-syntax-ns#langString has no ORKG equivalent, so the property is given no type',
            'A property whose path is not a single property (a sequence, an inverse, an alternative) was left out',
            'Left out, as a template property has no place for them: sh:in, sh:minLength',
        ]);
    });

    it('ignores cardinalities that are not whole numbers', () => {
        const [shape] = parse('ex:S a sh:NodeShape ; sh:property [ sh:path ex:p ; sh:minCount "one" ; sh:maxCount -1 ] .');

        expect(shape.properties[0]).toMatchObject({ minCount: null, maxCount: null });
    });

    it('answers no shape for a file without node shapes', () => {
        expect(parse('ex:a ex:b ex:c .')).toEqual([]);
        expect(parseShacl('')).toEqual([]);
    });

    it('rejects text that is not RDF, with the place of the mistake', () => {
        expect(() => parseShacl('this is not turtle')).toThrow(/^The file is not valid RDF\. .*line 1/);
    });
});
