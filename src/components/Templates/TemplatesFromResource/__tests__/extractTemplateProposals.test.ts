import { makeProperty, makeTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import { newClassLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import { extractTemplateProposals, findUncoveredPredicates } from '@/components/Templates/TemplatesFromResource/helpers/extractTemplateProposals';
import type { ExtractionInput } from '@/components/Templates/TemplatesFromResource/helpers/types';
import { getConfigByType } from '@/constants/DataTypes';
import { CLASSES, PREDICATES, RESOURCES } from '@/constants/graphSettings';
import type { Statement, Template } from '@/services/backend/types';

type Thing = Statement['object'];

const resource = (id: string, label: string, classes: string[] = []): Thing => ({ _class: 'resource', id, label, classes }) as Thing;
const literal = (label: string, datatype = 'xsd:string'): Thing => ({ _class: 'literal', id: `L-${label}`, label, datatype }) as Thing;
const statement = (subject: Thing, predicate: { id: string; label: string }, object: Thing): Statement =>
    ({ id: `S-${subject.id}-${predicate.id}-${object.id}`, subject, predicate, object }) as unknown as Statement;

// predicates
const HAS_PROBLEM = { id: PREDICATES.HAS_RESEARCH_PROBLEM, label: 'research problem' };
const R0 = { id: 'P23140', label: 'Basic reproduction number' };
const METHOD = { id: 'P_method', label: 'method' };
const SCORE = { id: 'P_score', label: 'score' };
const EVALUATION = { id: 'P_eval', label: 'evaluation' };
const METRIC = { id: 'P_metric', label: 'metric' };
const VALUE = { id: 'P_value', label: 'value' };
const DATASET = { id: 'P_dataset', label: 'dataset' };
const NAME = { id: 'P_name', label: 'name' };
const URL = { id: 'P_url', label: 'url' };
const LOCATION = { id: 'P_location', label: 'location' };
const MIXED = { id: 'P_mixed', label: 'mixed' };
const ANY = { id: 'P_any', label: 'related' };

// things
const contribution = resource('R1', 'Contribution 1', [CLASSES.CONTRIBUTION, 'C4000']);
const problem = resource('R_P', 'Estimating R0', [CLASSES.PROBLEM]);
const r0Value = resource('R_val', '3.1', ['C5001']);
const evaluation1 = resource('R_e1', 'Evaluation 1', ['C_eval']);
const evaluation2 = resource('R_e2', 'Evaluation 2', ['C_eval']);
const dataset1 = resource('R_d1', 'MNIST');
const dataset2 = resource('R_d2', 'CIFAR');
const location = resource('R_loc', 'Hannover', ['DCLocation']);
const foo = resource('R_x', 'x', ['Foo']);
const bar = resource('R_y', 'y', ['Bar']);

const contributionTemplate = makeTemplate({
    id: 'T1',
    label: 'R0 template',
    targetClass: { _class: 'class', id: 'C4000', label: 'R0 class' },
    properties: [makeProperty({ id: 'ps1', type: 'resource', path: R0 })],
});
const locationTemplate = makeTemplate({ id: 'T_loc', label: 'Location', targetClass: { _class: 'class', id: 'DCLocation', label: 'dc:Location' } });

const statements: Statement[] = [
    statement(contribution, HAS_PROBLEM, problem),
    statement(contribution, R0, r0Value),
    statement(contribution, METHOD, literal('SIR model')),
    statement(contribution, SCORE, literal('0.5', 'xsd:decimal')),
    statement(contribution, SCORE, literal('0.7', 'xsd:decimal')),
    statement(contribution, EVALUATION, evaluation1),
    statement(contribution, EVALUATION, evaluation2),
    statement(evaluation1, METRIC, literal('F1')),
    statement(evaluation1, VALUE, literal('0.9', 'xsd:decimal')),
    statement(evaluation2, METRIC, literal('Accuracy')),
    statement(contribution, DATASET, dataset1),
    statement(contribution, DATASET, dataset2),
    statement(dataset1, NAME, literal('MNIST')),
    statement(dataset2, NAME, literal('CIFAR-10')),
    statement(dataset2, URL, literal('https://example.org', 'xsd:anyURI')),
    statement(contribution, LOCATION, location),
    statement(contribution, MIXED, literal('text')),
    statement(contribution, MIXED, foo),
    statement(contribution, ANY, foo),
    statement(contribution, ANY, bar),
];

const input: ExtractionInput = {
    root: { id: 'R1', label: 'Contribution 1', classes: [CLASSES.CONTRIBUTION, 'C4000'] },
    statements,
    templatesByClass: { C4000: contributionTemplate, DCLocation: locationTemplate },
    classLabels: { C_eval: 'Evaluation run', DCLocation: 'dc:Location', Foo: 'Foo', Bar: 'Bar', C4000: 'R0 class' },
    context: { label: 'Paper title', researchFields: [{ id: 'R11', label: 'Science' }] },
};

const rangeOf = (property: { range: PropertyRange }): string | null => {
    if (property.range.kind === 'datatype') {
        return property.range.datatype.id;
    }
    return property.range.kind === 'class' ? property.range.class.id : null;
};

describe('extractTemplateProposals', () => {
    it('proposes the analysed resource first, named after its research problem, with a new class and the problem as relation', () => {
        const { proposals, appliedTemplates, root } = extractTemplateProposals(input);
        expect(root.id).toBe('R1');
        expect(appliedTemplates).toEqual([{ id: 'T1', label: 'R0 template' }]);

        const [rootProposal] = proposals;
        expect(rootProposal.depth).toBe(0);
        expect(rootProposal.via).toBeNull();
        expect(rootProposal.isNewClass).toBe(true);
        expect(rootProposal.draft.isNew).toBe(true);
        expect(rootProposal.draft.label).toBe('Estimating R0');
        expect(rootProposal.draft.targetClass?.label).toBe(newClassLabel('Estimating R0'));
        expect(rootProposal.draft.targetClass?.id).toMatch(/^tmp-/);
        expect(rootProposal.draft.relations).toEqual({
            researchFields: [{ id: 'R11', label: 'Science' }],
            researchProblems: [{ id: 'R_P', label: 'Estimating R0', _class: 'resource' }],
        });
        expect(rootProposal.resources).toEqual([{ id: 'R1', label: 'Contribution 1', classes: [CLASSES.CONTRIBUTION, 'C4000'] }]);
    });

    it('skips the properties an applied template already describes and never proposes the research problem', () => {
        const [rootProposal] = extractTemplateProposals(input).proposals;
        expect(rootProposal.skipped).toEqual([
            { path: { id: 'P23140', label: 'Basic reproduction number', _class: 'predicate' }, template: { id: 'T1', label: 'R0 template' } },
        ]);
        const paths = rootProposal.draft.properties.map((property) => property.path?.id);
        expect(paths).not.toContain(PREDICATES.HAS_RESEARCH_PROBLEM);
        expect(paths).not.toContain('P23140');
        expect(paths).toEqual(['P_method', 'P_score', 'P_eval', 'P_dataset', 'P_location', 'P_mixed', 'P_any']);
    });

    it('infers ranges from the values: datatypes, agreed classes, any resource, and nothing when they mix', () => {
        const { proposals } = extractTemplateProposals(input);
        const [rootProposal, evaluationProposal, datasetProposal] = proposals;
        const byPath = Object.fromEntries(rootProposal.draft.properties.map((property) => [property.path!.id, property]));

        expect(rangeOf(byPath.P_method)).toBe(CLASSES.STRING);
        expect(rangeOf(byPath.P_score)).toBe(CLASSES.DECIMAL);
        // the values have a free class of their own: the property links to that (proposed) class
        expect(rangeOf(byPath.P_eval)).toBe('C_eval');
        expect(rangeOf(byPath.P_eval)).toBe(evaluationProposal.draft.targetClass?.id);
        // values without a class share a new class named after the property
        expect(rangeOf(byPath.P_dataset)).toBe(datasetProposal.draft.targetClass?.id);
        expect(rangeOf(byPath.P_dataset)).toMatch(/^tmp-/);
        // a class that already has a template is linked, not proposed again
        expect(rangeOf(byPath.P_location)).toBe('DCLocation');
        expect(proposals.some((proposal) => proposal.draft.targetClass?.id === 'DCLocation')).toBe(false);
        expect(byPath.P_mixed.range).toEqual({ kind: 'none' });
        expect(rangeOf(byPath.P_any)).toBe(CLASSES.RESOURCE);
    });

    it('keeps cardinalities open and limits a property met once per resource to one value', () => {
        const [rootProposal] = extractTemplateProposals(input).proposals;
        const byPath = Object.fromEntries(rootProposal.draft.properties.map((property) => [property.path!.id, property]));
        expect(byPath.P_method).toMatchObject({ minCount: 0, maxCount: 1 });
        expect(byPath.P_score).toMatchObject({ minCount: 0, maxCount: null });
        expect(byPath.P_eval).toMatchObject({ minCount: 0, maxCount: null });
        expect(rootProposal.evidence[byPath.P_score.key]).toEqual({ occurrences: 2, resources: 1, samples: ['0.5', '0.7'] });
    });

    it('merges the nested resources of one class into one proposal that reuses the class', () => {
        const [, evaluationProposal] = extractTemplateProposals(input).proposals;
        expect(evaluationProposal).toMatchObject({ depth: 1, via: { id: 'P_eval' }, isNewClass: false });
        expect(evaluationProposal.draft.label).toBe('Evaluation run');
        expect(evaluationProposal.draft.targetClass).toEqual({ id: 'C_eval', label: 'Evaluation run', _class: 'class' });
        expect(evaluationProposal.resources.map((item) => item.id)).toEqual(['R_e1', 'R_e2']);
        expect(evaluationProposal.draft.properties.map((property) => property.path?.id)).toEqual(['P_metric', 'P_value']);
        const [metric] = evaluationProposal.draft.properties;
        expect(evaluationProposal.evidence[metric.key]).toEqual({ occurrences: 2, resources: 2, samples: ['F1', 'Accuracy'] });
        // nested templates get the research field, not the problem of the analysed resource
        expect(evaluationProposal.draft.relations).toEqual({ researchFields: [{ id: 'R11', label: 'Science' }], researchProblems: [] });
    });

    it('gives the values without a class a new class named after the property', () => {
        const [, , datasetProposal] = extractTemplateProposals(input).proposals;
        expect(datasetProposal).toMatchObject({ depth: 1, via: { id: 'P_dataset' }, isNewClass: true });
        expect(datasetProposal.draft.label).toBe('Dataset');
        expect(datasetProposal.draft.targetClass?.label).toBe('Dataset [C]');
        expect(datasetProposal.resources.map((item) => item.id)).toEqual(['R_d1', 'R_d2']);
        const byPath = Object.fromEntries(datasetProposal.draft.properties.map((property) => [property.path!.id, property]));
        expect(rangeOf(byPath.P_name)).toBe(CLASSES.STRING);
        expect(rangeOf(byPath.P_url)).toBe(getConfigByType('xsd:anyURI').classId);
    });

    it('proposes nothing when every property is already described, and says which templates apply', () => {
        const covered = extractTemplateProposals({
            ...input,
            statements: [statement(contribution, HAS_PROBLEM, problem), statement(contribution, R0, r0Value)],
        });
        expect(covered.proposals).toEqual([]);
        expect(covered.appliedTemplates).toEqual([{ id: 'T1', label: 'R0 template' }]);
    });

    it('reuses a free class of the analysed resource instead of creating one', () => {
        const [rootProposal] = extractTemplateProposals({
            ...input,
            root: { id: 'R1', label: 'Contribution 1', classes: [CLASSES.CONTRIBUTION, 'C_free'] },
            templatesByClass: { DCLocation: locationTemplate },
            classLabels: { ...input.classLabels, C_free: 'Free class' },
        }).proposals;
        expect(rootProposal.isNewClass).toBe(false);
        expect(rootProposal.draft.targetClass).toEqual({ id: 'C_free', label: 'Free class', _class: 'class' });
        expect(rootProposal.draft.label).toBe('Estimating R0');
    });

    it('falls back to the context label, then the resource label, when there is no research problem', () => {
        const withoutProblem = statements.filter((item) => item.predicate.id !== PREDICATES.HAS_RESEARCH_PROBLEM);
        expect(extractTemplateProposals({ ...input, statements: withoutProblem }).proposals[0].draft.label).toBe('Paper title');
        expect(extractTemplateProposals({ ...input, statements: withoutProblem, context: undefined }).proposals[0].draft.label).toBe(
            'Contribution 1',
        );
    });

    it('stops at the requested depth: deeper resources only lend their class to the range', () => {
        const { proposals } = extractTemplateProposals({ ...input, options: { maxDepth: 0 } });
        expect(proposals).toHaveLength(1);
        const byPath = Object.fromEntries(proposals[0].draft.properties.map((property) => [property.path!.id, property]));
        expect(rangeOf(byPath.P_eval)).toBe('C_eval');
        expect(rangeOf(byPath.P_dataset)).toBe(CLASSES.RESOURCE);
    });

    it('leaves excluded predicates out silently', () => {
        const [rootProposal] = extractTemplateProposals({ ...input, context: { excludedPredicateIds: ['P_method', 'P_dataset'] } }).proposals;
        const paths = rootProposal.draft.properties.map((property) => property.path?.id);
        expect(paths).not.toContain('P_method');
        expect(paths).not.toContain('P_dataset');
        expect(rootProposal.skipped.map((item) => item.path.id)).toEqual(['P23140']);
    });

    it('takes the most frequent datatype of mixed literals', () => {
        const [rootProposal] = extractTemplateProposals({
            ...input,
            statements: [
                statement(contribution, SCORE, literal('a')),
                statement(contribution, SCORE, literal('1', 'xsd:integer')),
                statement(contribution, SCORE, literal('2', 'xsd:integer')),
            ],
        }).proposals;
        expect(rangeOf(rootProposal.draft.properties[0])).toBe(CLASSES.INTEGER);
    });

    const nestedCase = (child: Thing, childStatements: Statement[] = []): ExtractionInput => ({
        root: { id: 'R1', label: 'Contribution 1', classes: ['C_free'] },
        statements: [statement(resource('R1', 'Contribution 1', ['C_free']), { id: 'P_link', label: 'link' }, child), ...childStatements],
        templatesByClass: {},
        classLabels: { C_free: 'Free class', C_custom: 'Custom class', C_eval: 'Evaluation run' },
    });

    const parentRange = (extraction: ExtractionInput) => {
        const [rootProposal] = extractTemplateProposals(extraction).proposals;
        return rangeOf(rootProposal.draft.properties[0]);
    };

    it('does not propose a nested research field, and keeps the property with that class as its range', () => {
        const field = resource('R_field', 'Computer science', [CLASSES.RESEARCH_FIELD]);
        const inner = resource('R_inner', 'Inner', ['C_inner']);
        const extraction = nestedCase(field, [
            statement(field, NAME, literal('Computer science')),
            statement(field, { id: 'P_inner', label: 'inner' }, inner),
            statement(inner, NAME, literal('Inner')),
        ]);
        const { proposals } = extractTemplateProposals(extraction);
        expect(proposals).toHaveLength(1);
        expect(proposals[0].resources.map((item) => item.id)).toEqual(['R1']);
        expect(parentRange(extraction)).toBe(CLASSES.RESEARCH_FIELD);
    });

    it('does not propose a nested paper, and points the parent property at Paper even when another class is listed first', () => {
        const paper = resource('R_paper', 'A paper', ['C_free', CLASSES.PAPER]);
        const extraction = nestedCase(paper, [statement(paper, NAME, literal('A paper'))]);
        const { proposals } = extractTemplateProposals(extraction);
        expect(proposals).toHaveLength(1);
        expect(proposals.some((proposal) => proposal.draft.targetClass?.id === CLASSES.PAPER)).toBe(false);
        expect(parentRange(extraction)).toBe(CLASSES.PAPER);
    });

    it('does not propose a nested system resource, and keeps the property with its class as the range', () => {
        const mainField = resource(RESOURCES.RESEARCH_FIELD_MAIN, 'Research fields', ['C_custom']);
        const inner = resource('R_inner', 'Inner', ['C_inner']);
        const extraction = nestedCase(mainField, [
            statement(mainField, NAME, literal('Research fields')),
            statement(mainField, { id: 'P_inner', label: 'inner' }, inner),
        ]);
        const { proposals } = extractTemplateProposals(extraction);
        expect(proposals).toHaveLength(1);
        expect(proposals[0].resources.map((item) => item.id)).not.toContain(RESOURCES.RESEARCH_FIELD_MAIN);
        expect(parentRange(extraction)).toBe('C_custom');
    });

    it('does not propose a nested resource whose class already has a template, and points the parent property at that class', () => {
        const located = resource('R_place', 'Hannover', ['DCLocation']);
        const extraction: ExtractionInput = {
            ...nestedCase(located, [statement(located, NAME, literal('Hannover'))]),
            templatesByClass: { DCLocation: locationTemplate },
            classLabels: { C_free: 'Free class', DCLocation: 'dc:Location' },
        };
        const { proposals } = extractTemplateProposals(extraction);
        expect(proposals).toHaveLength(1);
        expect(proposals.some((proposal) => proposal.draft.targetClass?.id === 'DCLocation')).toBe(false);
        expect(parentRange(extraction)).toBe('DCLocation');
    });

    const applyingTemplates = (extraction: ExtractionInput): Template[] =>
        [CLASSES.RESOURCE, ...extraction.root.classes]
            .map((classId) => extraction.templatesByClass[classId])
            .filter((template): template is Template => !!template);

    it('finds uncovered predicates on the root exactly when the extraction proposes a template', () => {
        const covered: ExtractionInput = {
            ...input,
            statements: [statement(contribution, HAS_PROBLEM, problem), statement(contribution, R0, r0Value)],
        };
        const systemChild: ExtractionInput = nestedCase(resource('R_paper', 'A paper', [CLASSES.PAPER]), [
            statement(resource('R_paper', 'A paper', [CLASSES.PAPER]), NAME, literal('A paper')),
        ]);
        [covered, input, systemChild].forEach((extraction) => {
            const hasProposal = extractTemplateProposals(extraction).proposals.length > 0;
            const hasUncovered =
                findUncoveredPredicates({
                    statements: extraction.statements.filter((item) => item.subject.id === extraction.root.id),
                    templates: applyingTemplates(extraction),
                    isRoot: true,
                    excludedPredicateIds: extraction.context?.excludedPredicateIds,
                }).uncovered.length > 0;
            expect(hasUncovered).toBe(hasProposal);
        });
    });
});
