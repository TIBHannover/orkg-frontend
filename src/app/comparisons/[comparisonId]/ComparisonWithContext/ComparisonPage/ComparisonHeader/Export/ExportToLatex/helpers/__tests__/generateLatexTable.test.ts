import { describe, expect, it } from 'vitest';

import generateLatexTable, {
    ORKG_CITATION_KEY,
} from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/generateLatexTable';
import { FlatTableRow } from '@/components/Comparison/ComparisonTable/hooks/useComparisonExport';
import { CLASSES } from '@/constants/graphSettings';
import { ComparisonSelectedPathFlattened, ComparisonTableColumn, ThingReference } from '@/services/backend/types';

const resource = (id: string, label: string, classes: string[] = []): ThingReference => ({ _class: 'resource_ref', id, label, classes });
const literal = (label: string): ThingReference => ({ _class: 'literal_ref', label, datatype: 'xsd:string' });
const predicate = (id: string, label: string): ComparisonSelectedPathFlattened => ({ id, label, type: 'PREDICATE', children: [] });
const column = (title: ThingReference, subtitle: ThingReference | null = null): ComparisonTableColumn => ({ title, subtitle, values: {} });
const row = (path: string[], values: (ThingReference | null)[]): FlatTableRow => ({ pathId: path[path.length - 1], path, values });

const paperColumns = [
    column(resource('R1', 'First paper', [CLASSES.PAPER]), resource('R11', 'Contribution 1')),
    column(resource('R2', 'Second paper', [CLASSES.PAPER]), resource('R21', 'Contribution 1')),
];
const predicates = [predicate('P1', 'method'), predicate('P2', 'result'), predicate('P3', 'value')];
const table = [row(['P1'], [literal('BERT'), literal('GPT')]), row(['P2', 'P3'], [literal('0.9'), null])];

const generate = (overrides: Partial<Parameters<typeof generateLatexTable>[0]> = {}) =>
    generateLatexTable({ table, columns: paperColumns, predicates, shouldCiteTitles: true, ...overrides });

describe('generateLatexTable', () => {
    it('builds the full table with a caption, a label and a footnote', () => {
        expect(
            generate({
                comparison: { id: 'R100', title: 'My comparison', description: 'About models' },
                footnote: 'https://orkg.org/comparisons/R100',
            }),
        ).toBe(
            [
                '\\begin{table}',
                '\\centering',
                `\\caption{This comparison table is built using ORKG \\protect \\cite{${ORKG_CITATION_KEY}}. My comparison - About models \\protect \\footnotemark}`,
                '\\begin{tabular}{|l|c|c|}',
                '\\textbf{Title} & \\textbf{\\cite{R1}} & \\textbf{\\cite{R2}} \\\\ \\hline',
                '\\textit{Contribution} & Contribution 1 & Contribution 1 \\\\',
                '\\textit{method} & BERT & GPT \\\\',
                '\\textit{result - value} & 0.9 & - \\\\',
                '\\end{tabular}',
                '\\label{tab:R100}',
                '\\end{table}',
                '\\footnotetext{https://orkg.org/comparisons/R100}',
            ].join('\n'),
        );
    });

    it('leaves the footnote and the comparison details out when they are not provided', () => {
        const latex = generate();
        expect(latex).toContain(`\\caption{This comparison table is built using ORKG \\protect \\cite{${ORKG_CITATION_KEY}}.}`);
        expect(latex).toContain('\\label{tab:ORKG}');
        expect(latex).not.toContain('footnote');
    });

    it('omits an empty description from the caption', () => {
        expect(generate({ comparison: { id: 'R100', title: 'My comparison', description: '' } })).toContain(
            '\\cite{Jaradeh2019Open}. My comparison}',
        );
    });

    it('shows the titles when they are not replaced by a reference', () => {
        expect(generate({ shouldCiteTitles: false })).toContain('\\textbf{Title} & \\textbf{First paper} & \\textbf{Second paper} \\\\ \\hline');
    });

    it('keeps the title of a column that is not a paper, since it has no reference to cite', () => {
        const columns = [...paperColumns, column(resource('R3', 'A dataset', ['Dataset']))];
        expect(generate({ columns })).toContain('\\textbf{\\cite{R1}} & \\textbf{\\cite{R2}} & \\textbf{A dataset} \\\\ \\hline');
    });

    it('keeps every column when titles are identical', () => {
        const columns = [column(resource('R1', 'Same paper', [CLASSES.PAPER])), column(resource('R1', 'Same paper', [CLASSES.PAPER]))];
        const latex = generate({ columns, shouldCiteTitles: false });
        expect(latex).toContain('\\begin{tabular}{|l|c|c|}');
        expect(latex).toContain('\\textbf{Title} & \\textbf{Same paper} & \\textbf{Same paper} \\\\ \\hline');
        expect(latex).toContain('\\textit{method} & BERT & GPT \\\\');
    });

    it('leaves the contribution row out when no column has a subtitle', () => {
        expect(generate({ columns: paperColumns.map(({ title }) => column(title)) })).not.toContain('Contribution');
    });

    it('escapes LaTeX special characters and collapses line breaks', () => {
        const latex = generate({
            columns: [column(resource('R1', 'Cost & benefit_analysis', [CLASSES.PAPER]))],
            predicates: [predicate('P1', 'accuracy (%)')],
            table: [row(['P1'], [literal('95% of $10 #1 {x} ~a ^b C:\\dir\n\nnext')])],
            comparison: { id: 'R100', title: 'R&D', description: 'first line\n\nsecond line' },
            shouldCiteTitles: false,
        });
        expect(latex).toContain('\\textbf{Cost \\& benefit\\_analysis}');
        expect(latex).toContain(
            '\\textit{accuracy (\\%)} & 95\\% of \\$10 \\#1 \\{x\\} \\textasciitilde{}a \\textasciicircum{}b C:\\textbackslash{}dir next \\\\',
        );
        expect(latex).toContain('R\\&D - first line second line}');
    });

    it('returns null when there is nothing to export', () => {
        expect(generate({ columns: [] })).toBeNull();
        expect(generate({ table: [] })).toBeNull();
    });
});
