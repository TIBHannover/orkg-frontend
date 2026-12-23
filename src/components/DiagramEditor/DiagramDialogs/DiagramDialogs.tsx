import { useReactFlow } from '@xyflow/react';
import { FC } from 'react';

import EntityDialog from '@/components/DiagramEditor/EntityDialog/EntityDialog';
import ExportDiagramDialog from '@/components/DiagramEditor/ExportDiagramDialog/ExportDiagramDialog';
import GroupDialog from '@/components/DiagramEditor/GroupDialog/GroupDialog';
import HelpDialog from '@/components/DiagramEditor/HelpDialog/HelpDialog';
import { isGroupNode } from '@/components/DiagramEditor/helpers/grouping';
import type { DiagramDialog, DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import useDiagramCommands from '@/components/DiagramEditor/hooks/useDiagramCommands';
import SaveDiagramDialog from '@/components/DiagramEditor/SaveDiagramDialog/SaveDiagramDialog';
import { ENTITIES } from '@/constants/graphSettings';
import type { Resource } from '@/services/backend/types';

const NODE_ENTITY_TYPES = [ENTITIES.RESOURCE];
// an edge is usually a property, but a resource can describe the relation too
const EDGE_ENTITY_TYPES = [ENTITIES.PREDICATE, ENTITIES.RESOURCE];

type DiagramDialogsProps = {
    dialog: DiagramDialog | null;
    onClose: () => void;
    /** The published diagram that is viewed or edited; undefined for a new diagram. */
    resource?: Resource;
    onSaved: (id: string) => void;
};

/** Renders the dialog the editor has open and applies its result to the diagram. */
const DiagramDialogs: FC<DiagramDialogsProps> = ({ dialog, onClose, resource, onSaved }) => {
    const { getNode, getEdge } = useReactFlow<DiagramNode, DiagramEdge>();
    const { addEntityNode, updateEntityNode, connect, updateEntityEdge, groupNodes, renameGroup } = useDiagramCommands();

    switch (dialog?.kind) {
        case 'addNode':
            return (
                <EntityDialog
                    title="Add node"
                    description="Select an ORKG resource, or type a label to add a node that is not linked to the ORKG."
                    submitLabel="Add node"
                    entityTypes={NODE_ENTITY_TYPES}
                    onClose={onClose}
                    onSubmit={(entity) => entity && addEntityNode(entity, dialog.position, dialog.parentId)}
                />
            );
        case 'editNode': {
            const node = getNode(dialog.nodeId);
            if (!node || isGroupNode(node)) {
                return null;
            }
            return (
                <EntityDialog
                    title="Edit node"
                    submitLabel="Save"
                    entityTypes={NODE_ENTITY_TYPES}
                    initialEntity={node.data}
                    onClose={onClose}
                    onSubmit={(entity) => entity && updateEntityNode(node.id, entity)}
                />
            );
        }
        case 'addEdge':
            return (
                <EntityDialog
                    title="Add edge"
                    description="Select an ORKG property or type a label. Leave the field empty for an edge without a label."
                    submitLabel="Add edge"
                    entityTypes={EDGE_ENTITY_TYPES}
                    isOptional
                    onClose={onClose}
                    onSubmit={(entity) => connect(dialog.connection, entity)}
                />
            );
        case 'editEdge': {
            const edge = getEdge(dialog.edgeId);
            if (!edge) {
                return null;
            }
            return (
                <EntityDialog
                    title="Edit edge"
                    description="Clear the field for an edge without a label."
                    submitLabel="Save"
                    entityTypes={EDGE_ENTITY_TYPES}
                    initialEntity={edge.data}
                    isOptional
                    onClose={onClose}
                    onSubmit={(entity) => updateEntityEdge(edge.id, entity)}
                />
            );
        }
        case 'addGroup':
            return <GroupDialog onClose={onClose} onSubmit={(label) => groupNodes(dialog.memberIds, label)} />;
        case 'renameGroup': {
            const group = getNode(dialog.groupId);
            if (!group || !isGroupNode(group)) {
                return null;
            }
            return <GroupDialog initialLabel={group.data.label} onClose={onClose} onSubmit={(label) => renameGroup(group.id, label)} />;
        }
        case 'save':
            return <SaveDiagramDialog previousVersion={resource} onSaved={onSaved} onClose={onClose} />;
        case 'export':
            return <ExportDiagramDialog label={resource?.label} onClose={onClose} />;
        case 'help':
            return <HelpDialog onClose={onClose} />;
        default:
            return null;
    }
};

export default DiagramDialogs;
