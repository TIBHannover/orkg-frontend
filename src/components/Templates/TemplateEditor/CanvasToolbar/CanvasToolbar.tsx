import {
    faArrowLeft,
    faDiagramProject,
    faDownload,
    faFileExport,
    faImage,
    faProjectDiagram,
    faQuestion,
    faRedo,
    faSave,
    faSitemap,
    faTableColumns,
    faUndo,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, ButtonGroup, buttonVariants, cn, Dropdown, Kbd, Tooltip } from '@heroui/react';
import Link from 'next/link';
import { FC } from 'react';

import ButtonWithLoading from '@/components/ButtonWithLoading/ButtonWithLoading';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useAutoLayout from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useEditorActions from '@/components/Templates/TemplateEditor/hooks/useEditorActions';
import useEditorHistory from '@/components/Templates/TemplateEditor/hooks/useEditorHistory';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useExportImage from '@/components/Templates/TemplateEditor/hooks/useExportImage';
import useExportSHACL from '@/components/Templates/TemplateEditor/hooks/useExportSHACL';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import useTemplateGraph from '@/components/Templates/TemplateEditor/hooks/useTemplateGraph';
import ProblemsPopover from '@/components/Templates/TemplateEditor/ProblemsPopover/ProblemsPopover';
import ShortcutsHelp from '@/components/Templates/TemplateEditor/ShortcutsHelp/ShortcutsHelp';

type CanvasToolbarProps = {
    showInspector: boolean;
    onToggleInspector: () => void;
    /** Where the Back link leads (it asks first when there are unsaved changes); without it the toolbar shows no Back link. */
    backHref?: string;
    /** Names the destination, not the template: the template's name is the toolbar title. */
    backLabel?: string;
    /** Opens the guided tour of the editor (its "Take the tour" button). */
    onStartTour?: () => void;
};

const ToolbarButton: FC<{
    label: string;
    shortcut?: string;
    onPress: () => void;
    isDisabled?: boolean;
    children: React.ReactNode;
    isActive?: boolean;
}> = ({ label, shortcut, onPress, isDisabled, children, isActive }) => (
    <Tooltip delay={300}>
        <Button
            isIconOnly
            size="sm"
            variant={isActive ? 'secondary' : 'tertiary'}
            aria-label={label}
            onPress={onPress}
            isDisabled={isDisabled}
            className="!h-8 !w-8 !min-w-8"
        >
            {children}
        </Button>
        <Tooltip.Content>
            <span className="inline-flex items-center gap-2">
                {label}
                {shortcut && <Kbd className="text-[10px]">{shortcut}</Kbd>}
            </span>
        </Tooltip.Content>
    </Tooltip>
);

const CanvasToolbar: FC<CanvasToolbarProps> = ({ showInspector, onToggleInspector, backHref, backLabel = 'Back', onStartTour }) => {
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const { rootId, templates, isDirty } = useTemplateEditor();
    const { canUndo, canRedo, undo, redo } = useEditorHistory();
    const { runLayout } = useAutoLayout();
    const { expandAll, setExpandAll, isResolving } = useTemplateGraph();
    const { exportImage, isConvertingToImage } = useExportImage(`template-${rootId}.png`);
    const { exportSHACL, isConvertingToSHACL } = useExportSHACL();
    const { save, isSaving, saveLabel } = useEditorActions();
    const rootLabel = getTemplateLabel(templates[rootId]);

    return (
        <div
            data-header-extension
            className="relative z-10 flex flex-wrap items-center gap-2 border-b border-border bg-surface-tertiary px-3 py-2 shadow-[0_5px_8px_-3px_rgba(0,0,0,0.13)]"
            role="toolbar"
            aria-label="Diagram toolbar"
        >
            {backHref && (
                <>
                    <Link href={backHref} className={cn(buttonVariants({ variant: 'tertiary', size: 'sm' }), '!h-8 shrink-0 text-foreground')}>
                        <FontAwesomeIcon icon={faArrowLeft} />
                        {backLabel}
                    </Link>
                    <span className="mx-1 h-6 w-px bg-border-secondary" aria-hidden />
                </>
            )}
            <h2 className="m-0 mr-1 hidden min-w-0 max-w-[260px] items-center gap-2 truncate text-sm font-semibold md:flex" title={rootLabel}>
                <FontAwesomeIcon icon={faDiagramProject} className="text-muted" />
                <span className="truncate">{rootLabel}</span>
            </h2>
            <ToolbarButton
                label={showInspector ? 'Hide inspector' : 'Show inspector'}
                shortcut="I"
                onPress={onToggleInspector}
                isActive={showInspector}
            >
                <FontAwesomeIcon icon={faTableColumns} />
            </ToolbarButton>

            {isEditMode && (
                <ButtonGroup size="sm" variant="tertiary" aria-label="History" data-tour="history">
                    <ToolbarButton label="Undo" shortcut="⌘Z" onPress={undo} isDisabled={!canUndo}>
                        <FontAwesomeIcon icon={faUndo} />
                    </ToolbarButton>
                    <ToolbarButton label="Redo" shortcut="⇧⌘Z" onPress={redo} isDisabled={!canRedo}>
                        <FontAwesomeIcon icon={faRedo} />
                    </ToolbarButton>
                </ButtonGroup>
            )}

            <ButtonGroup size="sm" variant="tertiary" aria-label="Layout" data-tour="layout-buttons">
                <ToolbarButton label="Auto-layout" shortcut="L" onPress={runLayout}>
                    <FontAwesomeIcon icon={faSitemap} />
                </ToolbarButton>
                <ToolbarButton
                    label={expandAll ? 'Collapse to the opened template and its neighbours' : 'Expand all linked templates'}
                    onPress={() => setExpandAll(!expandAll)}
                    isActive={expandAll}
                >
                    <FontAwesomeIcon icon={faProjectDiagram} spin={isResolving} />
                </ToolbarButton>
            </ButtonGroup>

            <ProblemsPopover />

            <div className="ml-auto flex items-center gap-2">
                <Dropdown>
                    <Button size="sm" variant="tertiary" className="!h-8" aria-label="Export">
                        <FontAwesomeIcon icon={faDownload} /> <span className="hidden md:inline">Export</span>
                    </Button>
                    <Dropdown.Popover placement="bottom end">
                        <Dropdown.Menu>
                            <Dropdown.Item onAction={exportImage} textValue="Download image" isDisabled={isConvertingToImage}>
                                <FontAwesomeIcon icon={faImage} className="mr-2 text-muted" />
                                {isConvertingToImage ? 'Rendering…' : 'Download image (PNG)'}
                            </Dropdown.Item>
                            <Dropdown.Item onAction={exportSHACL} textValue="Export as SHACL" isDisabled={isConvertingToSHACL}>
                                <FontAwesomeIcon icon={faFileExport} className="mr-2 text-muted" />
                                {isConvertingToSHACL ? 'Exporting…' : 'Export as SHACL'}
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown.Popover>
                </Dropdown>
                <ShortcutsHelp />
                {onStartTour && (
                    <Tooltip delay={300}>
                        <Button
                            size="sm"
                            variant="tertiary"
                            className="!h-8 !px-2"
                            aria-label="Take the tour"
                            onPress={onStartTour}
                            data-tour="tour-button"
                        >
                            <FontAwesomeIcon icon={faQuestion} />
                        </Button>
                        <Tooltip.Content>Take the tour of the editor</Tooltip.Content>
                    </Tooltip>
                )}
                {(isEditMode || isSaving) && (
                    <ButtonWithLoading
                        size="sm"
                        variant="primary"
                        className="!h-8"
                        isLoading={isSaving}
                        loadingMessage="Saving"
                        isDisabled={isSaving || !isDirty}
                        onPress={() => save()}
                        data-tour="save"
                    >
                        <FontAwesomeIcon icon={faSave} /> {saveLabel}
                    </ButtonWithLoading>
                )}
            </div>
        </div>
    );
};

export default CanvasToolbar;
