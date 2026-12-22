import { FlatTableRow } from '@/components/Comparison/ComparisonTable/hooks/useComparisonExport';
import { CLASSES } from '@/constants/graphSettings';
import { Comparison, ComparisonSelectedPathFlattened, ComparisonTableColumn, ResourceThingReference, ThingReference } from '@/services/backend/types';

export const ORKG_CITATION_KEY = 'Jaradeh2019Open';

const EMPTY_CELL = '-';

const ESCAPED_CHARACTERS: Record<string, string> = {
    '\\': '\\textbackslash{}',
    '&': '\\&',
    '%': '\\%',
    $: '\\$',
    '#': '\\#',
    _: '\\_',
    '{': '\\{',
    '}': '\\}',
    '~': '\\textasciitilde{}',
    '^': '\\textasciicircum{}',
};

// whitespace is collapsed because a blank line ends the paragraph, which is an error inside \caption and table cells
const escapeLatex = (text: string) =>
    text
        .replace(/[\\&%$#_{}~^]/g, (character) => ESCAPED_CHARACTERS[character])
        .replace(/\s+/g, ' ')
        .trim();

export const isPaperReference = (thing: ThingReference): thing is ResourceThingReference =>
    thing._class === 'resource_ref' && thing.classes.includes(CLASSES.PAPER);

type GenerateLatexTableParams = {
    table: FlatTableRow[];
    columns: ComparisonTableColumn[];
    predicates: ComparisonSelectedPathFlattened[];
    comparison?: Pick<Comparison, 'id' | 'title' | 'description'>;
    shouldCiteTitles: boolean;
    footnote?: string;
};

const generateLatexTable = ({ table, columns, predicates, comparison, shouldCiteTitles, footnote }: GenerateLatexTableParams) => {
    if (columns.length === 0 || table.length === 0) {
        return null;
    }

    const predicateLabels = new Map(predicates.map(({ id, label }) => [id, label]));
    const header = [
        '\\textbf{Title}',
        ...columns.map(({ title }) => `\\textbf{${shouldCiteTitles && isPaperReference(title) ? `\\cite{${title.id}}` : escapeLatex(title.label)}}`),
    ];
    const hasSubtitles = columns.some(({ subtitle }) => subtitle?.label);
    const rows = [
        ...(hasSubtitles ? [{ label: 'Contribution', cells: columns.map(({ subtitle }) => subtitle?.label ?? '') }] : []),
        ...table.map(({ path, values }) => ({
            label: path.map((predicateId) => predicateLabels.get(predicateId) ?? '').join(' - '),
            cells: columns.map((_, columnIndex) => values[columnIndex]?.label ?? ''),
        })),
    ];
    const caption = [
        `This comparison table is built using ORKG \\protect \\cite{${ORKG_CITATION_KEY}}.`,
        ...(comparison?.title ? [[comparison.title, comparison.description].filter(Boolean).map(escapeLatex).join(' - ')] : []),
        ...(footnote ? ['\\protect \\footnotemark'] : []),
    ].join(' ');

    return [
        '\\begin{table}',
        '\\centering',
        `\\caption{${caption}}`,
        `\\begin{tabular}{|l|${columns.map(() => 'c').join('|')}|}`,
        `${header.join(' & ')} \\\\ \\hline`,
        ...rows.map(
            ({ label, cells }) => `${[`\\textit{${escapeLatex(label)}}`, ...cells.map((cell) => escapeLatex(cell) || EMPTY_CELL)].join(' & ')} \\\\`,
        ),
        '\\end{tabular}',
        `\\label{tab:${comparison?.id ?? 'ORKG'}}`,
        '\\end{table}',
        ...(footnote ? [`\\footnotetext{${escapeLatex(footnote)}}`] : []),
    ].join('\n');
};

export default generateLatexTable;
