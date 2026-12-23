import { faObjectUngroup, faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, cn } from '@heroui/react';
import { Handle, type NodeProps, NodeToolbar, Position } from '@xyflow/react';
import { FC, memo, useContext } from 'react';

import { DropTargetContext } from '@/components/DiagramEditor/context/DiagramEditorContext';
import type { GroupNodeType } from '@/components/DiagramEditor/helpers/types';
import useDiagramCommands from '@/components/DiagramEditor/hooks/useDiagramCommands';
import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';

/**
 * The frame around the nodes of a group, with the group's label on top. Its size is not its own:
 * `fitGroups` keeps it wrapped around the nodes. The label bar is as tall as `GROUP_HEADER_HEIGHT`.
 */
const GroupNode: FC<NodeProps<GroupNodeType>> = ({ id, data, selected }) => {
    const { isEditing, openDialog } = useDiagramEditor();
    const { ungroup } = useDiagramCommands();
    const isDropTarget = useContext(DropTargetContext) === id;

    return (
        <div
            className={cn(
                'absolute inset-0 overflow-hidden rounded-lg border-2 border-dashed bg-secondary/10 text-left transition-colors',
                selected ? 'border-accent' : 'border-secondary',
                isDropTarget && 'border-solid border-accent bg-accent/10',
            )}
            data-testid={`diagram-group-${id}`}
        >
            {isEditing && selected && (
                <NodeToolbar position={Position.Top} offset={8} className="nodrag flex gap-1 rounded-md border border-border bg-surface p-1 shadow">
                    <Button size="sm" variant="ghost" className="!h-7" onPress={() => openDialog({ kind: 'renameGroup', groupId: id })}>
                        <FontAwesomeIcon icon={faPen} /> Rename
                    </Button>
                    <Button size="sm" variant="ghost" className="!h-7" onPress={() => ungroup(id)}>
                        <FontAwesomeIcon icon={faObjectUngroup} /> Ungroup
                    </Button>
                </NodeToolbar>
            )}
            <Handle type="target" position={Position.Top} />
            <div className="h-8 truncate bg-secondary-solid px-3 text-sm leading-8 font-medium text-white" title={data.label}>
                {data.label}
            </div>
            <Handle type="source" position={Position.Bottom} />
        </div>
    );
};

export default memo(GroupNode);
