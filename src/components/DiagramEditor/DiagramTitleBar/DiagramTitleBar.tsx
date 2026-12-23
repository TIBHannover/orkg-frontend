import { faEllipsisV, faPen, faQuestionCircle, faRefresh, faSave, faTimes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Dropdown, Tooltip } from '@heroui/react';
import { useNodesStore } from '@xyflow/react';
import { FC } from 'react';

import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';
import RequireAuthentication from '@/components/RequireAuthentication/RequireAuthentication';
import TitleBar from '@/components/TitleBar/TitleBar';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import type { Resource } from '@/services/backend/types';

type DiagramTitleBarProps = {
    /** The published diagram that is viewed or edited; undefined for a new diagram. */
    resource?: Resource;
    onStartEditing: () => void;
    onStopEditing: () => void;
    /** Empties the canvas of a new diagram. */
    onReset: () => void;
};

/** The title of the diagram page with its actions. Must be rendered inside the ReactFlowProvider. */
const DiagramTitleBar: FC<DiagramTitleBarProps> = ({ resource, onStartEditing, onStopEditing, onReset }) => {
    const { isEditing, openDialog } = useDiagramEditor();
    const isEmpty = useNodesStore((store) => store.nodes.length === 0);

    return (
        <TitleBar
            buttonGroup={
                <>
                    {resource && !isEditing && (
                        <RequireAuthentication component={Button} size="sm" className="button--orkg-secondary" onClick={onStartEditing}>
                            <FontAwesomeIcon icon={faPen} /> Edit
                        </RequireAuthentication>
                    )}
                    {resource && isEditing && (
                        <Button size="sm" className="button--orkg-secondary" onPress={onStopEditing}>
                            <FontAwesomeIcon icon={faTimes} /> Stop editing
                        </Button>
                    )}
                    {isEditing && (
                        <RequireAuthentication
                            component={Button}
                            size="sm"
                            className="button--orkg-secondary"
                            onClick={() => openDialog({ kind: 'save' })}
                            isDisabled={isEmpty}
                        >
                            <FontAwesomeIcon icon={faSave} /> Save
                        </RequireAuthentication>
                    )}
                    {!resource && !isEmpty && (
                        <Button size="sm" className="button--orkg-secondary" onPress={onReset}>
                            <FontAwesomeIcon icon={faRefresh} /> Reset
                        </Button>
                    )}
                    {resource && (
                        <Dropdown>
                            <Button size="sm" isIconOnly aria-label="More options" className="button--orkg-secondary">
                                <FontAwesomeIcon icon={faEllipsisV} />
                            </Button>
                            <Dropdown.Popover placement="bottom end">
                                <Dropdown.Menu>
                                    <Dropdown.Item onAction={() => openDialog({ kind: 'export' })} textValue="Export diagram">
                                        Export diagram
                                    </Dropdown.Item>
                                    <Dropdown.Item href={`${reverse(ROUTES.RESOURCE, { id: resource.id })}?noRedirect`} textValue="View resource">
                                        View resource
                                    </Dropdown.Item>
                                </Dropdown.Menu>
                            </Dropdown.Popover>
                        </Dropdown>
                    )}
                </>
            }
        >
            <span className="inline-flex items-center gap-2 align-middle">
                <span>{resource ? `Diagram: ${resource.label}` : 'Create diagram'}</span>
                {isEditing && (
                    <Tooltip delay={300}>
                        <Button
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            aria-label="How to use the diagram editor"
                            className="text-accent"
                            onPress={() => openDialog({ kind: 'help' })}
                        >
                            <FontAwesomeIcon icon={faQuestionCircle} />
                        </Button>
                        <Tooltip.Content>How to use the diagram editor</Tooltip.Content>
                    </Tooltip>
                )}
            </span>
        </TitleBar>
    );
};

export default DiagramTitleBar;
