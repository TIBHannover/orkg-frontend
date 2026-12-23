import { Alert, Button, Modal, toast } from '@heroui/react';
import { type NestedListAccessors, type NestedReorderEvent, reorderNestedList, useAutoScroll } from '@orkg/pragmatic-dnd-hooks';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import useSWR from 'swr';

import useManagePropertiesModal from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonPage/hooks/useManagePropertiesModal';
import PathList from '@/components/Comparison/ComparisonTable/ColumnHeaders/FirstColumnHeader/TablePathsModal/PathList/PathList';
import { PathWithSettings } from '@/components/Comparison/ComparisonTable/ColumnHeaders/FirstColumnHeader/TablePathsModal/types';
import useComparison from '@/components/Comparison/hooks/useComparison';
import useComparisonExtractTemplate, { UNSAVED_SELECTION_REASON } from '@/components/Comparison/hooks/useComparisonExtractTemplate';
import { toggleSelectPath, toUpdatePaths, updatePathNode } from '@/components/Comparison/utils/pathTree';
import LoadingOverlay from '@/components/LoadingOverlay/LoadingOverlay';
import ExtractTemplateTrigger, {
    COMPARISON_EXTRACT_TOOLTIP,
} from '@/components/Templates/TemplatesFromResource/ExtractTemplateTrigger/ExtractTemplateTrigger';
import { comparisonUrl, getComparisonTablePaths, updateComparisonContents } from '@/services/backend/comparisons';
import { getBackendErrorMessage } from '@/services/backend/problemDetails';
import { ComparisonPath } from '@/services/backend/types';

const toggleExpandPath = (paths: PathWithSettings[], targetPath: string[]): PathWithSettings[] =>
    updatePathNode(paths, targetPath, (path) => ({ ...path, isExpanded: !path.isExpanded }));

const mergeSelectedPathsWithTablePaths = (selectedPaths: ComparisonPath[], tablePaths: ComparisonPath[]): PathWithSettings[] => {
    const map = new Map<string, PathWithSettings>();

    selectedPaths.forEach((node) =>
        map.set(node.id, { ...node, isExpanded: true, isSelected: true, children: node.children ? [...node.children] : [] }),
    );

    tablePaths.forEach((node) => {
        const existing = map.get(node.id);
        map.set(node.id, {
            ...node,
            ...existing,
            sources: node.sources,
            children: node.children ? mergeSelectedPathsWithTablePaths(existing?.children || [], node.children) : existing?.children || [],
        });
    });

    return Array.from(map.values());
};

const pathAccessors: NestedListAccessors<PathWithSettings> = {
    getId: (path) => path.id,
    getChildren: (path) => path.children,
    setChildren: (path, children) => ({ ...path, children }),
};

const TablePathsModal = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [pathsNew, setPathsNew] = useState<PathWithSettings[]>([]);
    const [hasUnsavedSelection, setHasUnsavedSelection] = useState(false);
    const { closeManageProperties } = useManagePropertiesModal();
    const { isVisible: canExtractTemplate, reason: extractReason, href: extractHref } = useComparisonExtractTemplate();
    const disabledReason = hasUnsavedSelection ? UNSAVED_SELECTION_REASON : extractReason;
    const router = useRouter();

    const { comparison, comparisonContents, mutateComparisonContents } = useComparison();

    // keep the path list scrolling while a row is dragged near the modal body's edges
    const { scrollContainerRef } = useAutoScroll();

    const { data: tablePaths, isLoading: isLoadingTablePaths } = useSWR(
        comparison?.id ? [comparison?.id, comparisonUrl, 'getComparisonTablePaths'] : null,
        ([params]) => getComparisonTablePaths(params),
        {
            revalidateOnMount: true,
        },
    );

    useEffect(() => {
        if (tablePaths && comparisonContents?.selectedPaths) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setPathsNew(mergeSelectedPathsWithTablePaths(comparisonContents?.selectedPaths, tablePaths));
            setHasUnsavedSelection(false);
        }
    }, [comparisonContents?.selectedPaths, tablePaths]);

    if (!comparison) {
        return null;
    }

    const handleToggleExpandPath = (propertyPath: string[]) => {
        setPathsNew(toggleExpandPath(pathsNew, propertyPath));
    };

    const handleSelectPath = (propertyPath: string[]) => {
        setHasUnsavedSelection(true);
        setPathsNew(toggleSelectPath(pathsNew, propertyPath));
    };

    const handleReorder = (event: NestedReorderEvent) => {
        setHasUnsavedSelection(true);
        setPathsNew((prevPaths) => reorderNestedList(prevPaths, event, pathAccessors));
    };

    const handleSelect = async () => {
        setIsLoading(true);
        try {
            await updateComparisonContents({
                id: comparison.id,
                selectedPaths: toUpdatePaths(pathsNew),
            });
            await mutateComparisonContents();
            setHasUnsavedSelection(false);
            closeManageProperties();
        } catch (error) {
            console.error(error);
            // the selection stays as it is, so the user can try again or close the modal
            toast.danger(await getBackendErrorMessage(error, 'The selected properties could not be saved'));
        } finally {
            setIsLoading(false);
        }
    };

    const isBusy = isLoadingTablePaths || isLoading;

    const handleOpenChange = (open: boolean) => {
        if (!open && !isBusy) {
            closeManageProperties();
        }
    };

    return (
        <Modal.Backdrop isOpen onOpenChange={handleOpenChange} isDismissable={!isBusy} isKeyboardDismissDisabled={isBusy}>
            <Modal.Container size="lg">
                <Modal.Dialog className="max-w-3xl">
                    <LoadingOverlay isLoading={isBusy} className="rounded" />
                    <Modal.CloseTrigger />
                    <Modal.Header className="flex-row items-center justify-between gap-3">
                        <Modal.Heading>Select properties</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body ref={scrollContainerRef} className="pt-4 pb-2 px-1">
                        <p className="text-sm mb-4">
                            The following properties reflect the full path of nested resources across the comparison sources, up to 10 levels deep.
                        </p>
                        {!isLoadingTablePaths && pathsNew.length > 0 && (
                            <PathList
                                paths={pathsNew}
                                handleReorder={handleReorder}
                                handleToggleExpandPath={handleToggleExpandPath}
                                handleSelectPath={handleSelectPath}
                            />
                        )}
                        {!isLoadingTablePaths && pathsNew.length === 0 && (
                            <Alert status="accent">
                                No properties available for selection. Add sources or edit data from your sources and try again
                            </Alert>
                        )}
                    </Modal.Body>
                    {!isLoadingTablePaths && pathsNew.length > 0 && (
                        <Modal.Footer className="gap-2">
                            {canExtractTemplate && (
                                <div className="mr-auto">
                                    <ExtractTemplateTrigger
                                        tooltip={disabledReason ?? COMPARISON_EXTRACT_TOOLTIP}
                                        isDisabled={disabledReason !== null}
                                        onPress={() => {
                                            // Closing the modal writes the comparison URL and cancels this navigation.
                                            if (extractHref) {
                                                router.push(extractHref);
                                            }
                                        }}
                                    />
                                </div>
                            )}
                            <Button onPress={handleSelect}>Select</Button>
                        </Modal.Footer>
                    )}
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default TablePathsModal;
