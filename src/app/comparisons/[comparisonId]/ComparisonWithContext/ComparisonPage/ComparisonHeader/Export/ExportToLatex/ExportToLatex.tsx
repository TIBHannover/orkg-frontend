import { Alert, Button, Checkbox, Description, Modal, Tabs } from '@heroui/react';
import dayjs from 'dayjs';
import { useState } from 'react';
import useSWR from 'swr';

import CopyableOutput from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/CopyableOutput/CopyableOutput';
import generateLatexTable from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/generateLatexTable';
import getBibtexReferences, {
    getPaperReferences,
} from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/ComparisonHeader/Export/ExportToLatex/helpers/getBibtexReferences';
import useComparisonExport from '@/components/Comparison/ComparisonTable/hooks/useComparisonExport';
import useComparison from '@/components/Comparison/hooks/useComparison';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { papersUrl } from '@/services/backend/papers';
import { getPublicUrl } from '@/utils';

type ExportToLatexProps = {
    toggle: () => void;
};

const ExportToLatex = ({ toggle }: ExportToLatexProps) => {
    const [shouldCiteTitles, setShouldCiteTitles] = useState(true);
    const [shouldIncludeFootnote, setShouldIncludeFootnote] = useState(true);
    const [accessDate] = useState(() => dayjs().format('YYYY MMM DD'));

    const { comparison, selectedPathsFlattened } = useComparison();
    const { table, columns } = useComparisonExport();

    const permalink = `${getPublicUrl()}${reverse(ROUTES.COMPARISON, { comparisonId: comparison?.id ?? '' })}`;
    const latexTable = generateLatexTable({
        table,
        columns,
        predicates: selectedPathsFlattened,
        comparison,
        shouldCiteTitles,
        footnote: shouldIncludeFootnote ? `${permalink} [accessed ${accessDate}]` : undefined,
    });

    const {
        data: bibtexReferences,
        error,
        isLoading,
        isValidating,
        mutate,
    } = useSWR([getPaperReferences(columns), papersUrl, 'getBibtexReferences'], ([papers]) => getBibtexReferences(papers));

    return (
        <Modal.Backdrop
            isOpen
            onOpenChange={(open) => {
                if (!open) toggle();
            }}
        >
            <Modal.Container size="lg" placement="top">
                <Modal.Dialog className="sm:max-w-3xl">
                    <Modal.CloseTrigger />
                    <Modal.Header>
                        <Modal.Heading>LaTeX export</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body>
                        <Tabs defaultSelectedKey="table" className="w-full p-1">
                            <Tabs.ListContainer className="mb-6">
                                <Tabs.List aria-label="LaTeX export">
                                    <Tabs.Tab id="table">
                                        LaTeX table
                                        <Tabs.Indicator />
                                    </Tabs.Tab>
                                    <Tabs.Tab id="references">
                                        BibTeX references
                                        <Tabs.Indicator />
                                    </Tabs.Tab>
                                </Tabs.List>
                            </Tabs.ListContainer>
                            <Tabs.Panel id="table">
                                {latexTable ? (
                                    <CopyableOutput label="LaTeX table output" value={latexTable}>
                                        <Checkbox isSelected={shouldCiteTitles} onChange={setShouldCiteTitles}>
                                            <Checkbox.Content>
                                                <Checkbox.Control>
                                                    <Checkbox.Indicator />
                                                </Checkbox.Control>
                                                Replace contribution titles by reference
                                            </Checkbox.Content>
                                            <Description>Titles can be long, a reference like [1] keeps the columns narrow</Description>
                                        </Checkbox>
                                        <Checkbox isSelected={shouldIncludeFootnote} onChange={setShouldIncludeFootnote}>
                                            <Checkbox.Content>
                                                <Checkbox.Control>
                                                    <Checkbox.Indicator />
                                                </Checkbox.Control>
                                                Include a persistent link to this page as a footnote
                                            </Checkbox.Content>
                                        </Checkbox>
                                    </CopyableOutput>
                                ) : (
                                    <Alert status="warning">
                                        <Alert.Indicator />
                                        <Alert.Content>
                                            <Alert.Description>
                                                There is nothing to export, the comparison table has no visible columns or properties.
                                            </Alert.Description>
                                        </Alert.Content>
                                    </Alert>
                                )}
                            </Tabs.Panel>
                            <Tabs.Panel id="references">
                                {error ? (
                                    <Alert status="danger">
                                        <Alert.Indicator />
                                        <Alert.Content>
                                            <Alert.Description>The references could not be generated.</Alert.Description>
                                        </Alert.Content>
                                        <Button size="sm" variant="danger" onPress={() => mutate()}>
                                            Try again
                                        </Button>
                                    </Alert>
                                ) : (
                                    <CopyableOutput label="BibTeX references output" value={bibtexReferences} isLoading={isLoading || isValidating} />
                                )}
                            </Tabs.Panel>
                        </Tabs>
                    </Modal.Body>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default ExportToLatex;
