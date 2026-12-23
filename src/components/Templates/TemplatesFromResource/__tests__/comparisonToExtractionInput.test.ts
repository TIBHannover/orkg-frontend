import { makeTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import type { PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import {
    comparisonApplyLabel,
    comparisonToProposalSource,
    countValuesPerColumn,
    expandResourcesByDraftId,
    richestColumnIndex,
} from '@/components/Templates/TemplatesFromResource/helpers/comparisonToExtractionInput';
import { extractTemplateProposals } from '@/components/Templates/TemplatesFromResource/helpers/extractTemplateProposals';
import { getConfigByType } from '@/constants/DataTypes';
import { CLASSES, RESOURCES } from '@/constants/graphSettings';
import type { ComparisonContents, ComparisonPath, ThingReference } from '@/services/backend/types';

const resource = (id: string, label: string, classes: string[] = []): ThingReference => ({
    _class: 'resource_ref',
    id,
    label,
    classes,
});

const literal = (label: string, datatype = 'xsd:string'): ThingReference => ({
    _class: 'literal_ref',
    label,
    datatype,
});

const predicate = (id: string, label: string, children: ComparisonPath[] = []): ComparisonPath => ({
    id,
    label,
    type: 'PREDICATE',
    children,
});

const rosetta = (id: string, label: string, children: ComparisonPath[] = []): ComparisonPath => ({
    id,
    label,
    type: 'ROSETTA_STONE_STATEMENT',
    children,
});

const row = (values: (ThingReference | null)[], children: ComparisonContents['values'][string][number]['children'] = {}) => ({
    values,
    children,
});

const contents = (
    parts: Pick<ComparisonContents, 'selectedPaths' | 'values'> & Partial<Pick<ComparisonContents, 'titles' | 'subtitles'>>,
): ComparisonContents => ({
    titles: parts.titles ?? [resource('Paper0', 'Paper 0'), resource('Paper1', 'Paper 1')],
    subtitles: parts.subtitles ?? [resource('C0', 'Contribution 0'), resource('C1', 'Contribution 1')],
    selectedPaths: parts.selectedPaths,
    values: parts.values,
});

const comparison = { id: 'RC', title: 'Compared methods' };

const rangeOf = (property: { range: PropertyRange }): string | null => {
    if (property.range.kind === 'datatype') {
        return property.range.datatype.id;
    }
    return property.range.kind === 'class' ? property.range.class.id : null;
};

describe('countValuesPerColumn', () => {
    it('counts nested predicate cells and ignores rosetta paths; a tie goes to the first column', () => {
        const table = contents({
            selectedPaths: [
                predicate('P0', 'method'),
                predicate('P1', 'evaluation', [predicate('P2', 'metric')]),
                rosetta('RS', 'statement', [predicate('P9', 'hidden')]),
            ],
            values: {
                P0: [row([literal('a'), literal('b')]), row([literal('c'), null])],
                P1: [row([resource('E0', 'Eval 0'), resource('E1', 'Eval 1')], { P2: [row([literal('F1'), null])] })],
                RS: [row([null, literal('x')]), row([null, literal('y')]), row([null, literal('z')])],
                P9: [row([literal('nope'), literal('nope')])],
            },
        });

        // column 0: a, c, E0, F1 = 4. column 1: b, E1 = 2. Rosetta cells are not counted.
        expect(countValuesPerColumn(table)).toEqual([4, 2]);
        expect(richestColumnIndex([2, 2, 1])).toBe(0);
        expect(richestColumnIndex([1, 3])).toBe(1);
    });
});

describe('comparisonToProposalSource', () => {
    const table = () =>
        contents({
            selectedPaths: [
                predicate('P0', 'method'),
                predicate('P1', 'evaluation', [predicate('P2', 'metric')]),
                rosetta('RS', 'statement', [predicate('P9', 'hidden')]),
            ],
            values: {
                P0: [row([literal('SIR'), null]), row([literal('SEIR'), null])],
                P1: [
                    row([resource('E0', 'Eval 0', ['C_eval']), resource('E1', 'Eval 1', ['C_eval'])], {
                        P2: [row([null, literal('F1')])],
                    }),
                ],
                RS: [row([literal('ignored'), literal('ignored')])],
                P9: [row([literal('hidden'), literal('hidden')])],
            },
        });

    it('follows the fullest column and re-parents a path it does not fill onto its parent value', () => {
        const source = comparisonToProposalSource(table(), comparison);

        // method gives column 0 two cells, column 1 one (the evaluation). Column 0 is the root.
        expect(source.root).toEqual({ id: 'C0', label: 'Contribution 0', classes: [] });
        expect(source.maxDepth).toBe(1);
        const subjects = source.statements.map((statement) => `${statement.subject.id} ${statement.predicate.id} ${statement.object.label}`);
        expect(subjects).toEqual(expect.arrayContaining(['C0 P0 SIR', 'C0 P0 SEIR', 'C0 P1 Eval 0', 'E0 P2 F1']));
        expect(subjects.some((line) => line.includes('P9') || line.includes('RS'))).toBe(false);
        // the grafted metric hangs off the preferred column's evaluation, not the donor's
        expect(subjects).not.toContain('E1 P2 F1');
    });

    it('takes a top-level path from the fullest other column when the preferred column has none', () => {
        const source = comparisonToProposalSource(
            contents({
                selectedPaths: [predicate('P0', 'method'), predicate('P3', 'score')],
                values: {
                    P0: [row([literal('a'), null]), row([literal('b'), null])],
                    P3: [row([null, literal('0.5', 'xsd:decimal')])],
                },
            }),
            comparison,
        );

        const score = source.statements.find((statement) => statement.predicate.id === 'P3');
        expect(score?.subject.id).toBe('C0');
        expect(score?.object.label).toBe('0.5');
    });

    it('keeps the donor column for the subtree of a path the preferred column does not fill', () => {
        const source = comparisonToProposalSource(
            contents({
                selectedPaths: [predicate('P0', 'method'), predicate('P1', 'evaluation', [predicate('P2', 'metric')])],
                values: {
                    P0: [row([literal('a'), null]), row([literal('b'), null])],
                    P1: [
                        row([null, resource('E1', 'Eval 1')], {
                            P2: [row([literal('from 0'), literal('from 1')])],
                        }),
                    ],
                },
            }),
            comparison,
        );

        const lines = source.statements.map((statement) => `${statement.subject.id} ${statement.predicate.id} ${statement.object.label}`);
        expect(lines).toContain('C0 P1 Eval 1');
        // column 1 owns the evaluation, so its metric wins and column 0's metric is not grafted back
        expect(lines).toContain('E1 P2 from 1');
        expect(lines).not.toContain('E1 P2 from 0');
    });

    it('uses the most frequent literal datatype of the preferred column', () => {
        const decimal = getConfigByType('xsd:decimal').classId;
        const source = comparisonToProposalSource(
            contents({
                titles: [resource('Paper0', 'Paper 0')],
                subtitles: [resource('C0', 'Contribution 0')],
                selectedPaths: [predicate('P3', 'score')],
                values: {
                    P3: [row([literal('1', 'xsd:decimal')]), row([literal('2', 'xsd:decimal')]), row([literal('n/a', 'xsd:string')])],
                },
            }),
            comparison,
        );
        const result = extractTemplateProposals({ ...source, templatesByClass: {}, classLabels: {} });
        const score = result.proposals[0].draft.properties.find((property) => property.path?.id === 'P3');
        expect(rangeOf(score!)).toBe(decimal);
    });

    it('does not propose a template for a nested value whose class already has one', () => {
        const source = comparisonToProposalSource(table(), comparison);
        const result = extractTemplateProposals({
            ...source,
            templatesByClass: {
                C_eval: makeTemplate({ id: 'T_eval', label: 'Evaluation', targetClass: { _class: 'class', id: 'C_eval', label: 'Evaluation' } }),
            },
            classLabels: { C_eval: 'Evaluation' },
        });

        expect(result.proposals).toHaveLength(1);
        const evaluation = result.proposals[0].draft.properties.find((property) => property.path?.id === 'P1');
        expect(rangeOf(evaluation!)).toBe('C_eval');
        expect(result.proposals[0].draft.properties.some((property) => property.path?.id === 'P2')).toBe(false);
    });
});

describe('expandResourcesByDraftId', () => {
    it('applies the root template to every source and a nested template to every eligible value at that path', () => {
        const table = contents({
            titles: [resource('Paper0', 'Paper 0'), resource('Paper1', 'Paper 1'), resource('Paper2', 'Paper 2')],
            subtitles: [resource('C0', 'Contribution 0'), resource('C1', 'Contribution 1'), resource('C2', 'Contribution 2')],
            selectedPaths: [predicate('P1', 'dataset', [predicate('P2', 'name')])],
            values: {
                P1: [
                    row([resource('D0', 'MNIST', ['C_data']), resource('D1', 'CIFAR', ['C_data']), resource('D2', 'A problem', [CLASSES.PROBLEM])], {
                        P2: [row([literal('MNIST'), literal('CIFAR'), literal('nope')])],
                    }),
                    row([null, resource('D3', 'Already described', ['C_templated']), resource(RESOURCES.RESEARCH_FIELD_MAIN, 'Main field', [])]),
                ],
            },
        });
        const source = comparisonToProposalSource(table, comparison);
        const templatesByClass = {
            C_templated: makeTemplate({ id: 'T', label: 'Existing', targetClass: { _class: 'class', id: 'C_templated', label: 'Existing' } }),
        };
        const result = extractTemplateProposals({ ...source, templatesByClass, classLabels: { C_data: 'Dataset' } });
        const resourcesByDraftId = expandResourcesByDraftId(result, source, templatesByClass);

        const rootProposal = result.proposals.find((proposal) => proposal.depth === 0)!;
        const nestedProposal = result.proposals.find((proposal) => proposal.depth > 0)!;
        expect(resourcesByDraftId[rootProposal.key].map((item) => item.id)).toEqual(['C0', 'C1', 'C2']);
        expect(resourcesByDraftId[nestedProposal.key].map((item) => item.id).sort()).toEqual(['D0', 'D1']);
        expect(comparisonApplyLabel(3, 2)).toBe('Apply the templates to the 3 sources of this comparison (and 2 nested resources)');
        expect(comparisonApplyLabel(1, 0)).toBe('Apply the templates to the 1 source of this comparison');
    });
});
