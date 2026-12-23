import { faObjectGroup } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import { NodeToolbar, type OnSelectionChangeFunc, Position, useOnSelectionChange } from '@xyflow/react';
import { FC, useCallback, useState } from 'react';

import { isGroupNode } from '@/components/DiagramEditor/helpers/grouping';
import type { DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import useDiagramEditor from '@/components/DiagramEditor/hooks/useDiagramEditor';

/**
 * The toolbar above a selection of several nodes: it is bound to the selected nodes together,
 * not to one of them, and turns them into a group. Groups themselves are left out: a group is
 * never put into another one.
 */
const SelectionToolbar: FC = () => {
    const { openDialog } = useDiagramEditor();
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // memoized: the hook registers the handler once
    const onChange: OnSelectionChangeFunc<DiagramNode, DiagramEdge> = useCallback(({ nodes }) => {
        setSelectedIds(nodes.filter((node) => !isGroupNode(node)).map((node) => node.id));
    }, []);
    useOnSelectionChange({ onChange });

    if (selectedIds.length < 2) {
        return null;
    }

    return (
        <NodeToolbar
            nodeId={selectedIds}
            isVisible
            position={Position.Top}
            offset={8}
            className="nodrag rounded-md border border-border bg-surface p-1 shadow"
        >
            <Button size="sm" variant="ghost" className="!h-7" onPress={() => openDialog({ kind: 'addGroup', memberIds: selectedIds })}>
                <FontAwesomeIcon icon={faObjectGroup} /> Group {selectedIds.length} nodes
            </Button>
        </NodeToolbar>
    );
};

export default SelectionToolbar;
