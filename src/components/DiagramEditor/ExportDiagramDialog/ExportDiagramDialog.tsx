import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Alert, Button, Modal } from '@heroui/react';
import { useReactFlow } from '@xyflow/react';
import { FC } from 'react';

import { toFileName, toGraphML, toJSON } from '@/components/DiagramEditor/helpers/exportDiagram';
import type { DiagramEdge, DiagramNode } from '@/components/DiagramEditor/helpers/types';
import { downloadTextFile } from '@/utilsTyped';

type ExportDiagramDialogProps = {
    /** The label of the diagram: it names the downloaded file. */
    label?: string;
    onClose: () => void;
};

/** Downloads the diagram on the canvas as GraphML or JSON. Must be rendered inside the ReactFlowProvider. */
const ExportDiagramDialog: FC<ExportDiagramDialogProps> = ({ label, onClose }) => {
    const { getNodes, getEdges } = useReactFlow<DiagramNode, DiagramEdge>();
    // read on click: the nodes carry the measured size the GraphML geometry needs
    const getDiagram = () => ({ nodes: getNodes(), edges: getEdges() });

    return (
        <Modal.Backdrop
            isOpen
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
        >
            <Modal.Container size="md">
                <Modal.Dialog className="sm:max-w-lg">
                    <Modal.CloseTrigger />
                    <Modal.Header>
                        <Modal.Heading>Export diagram</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body>
                        <Alert status="accent">
                            <Alert.Indicator />
                            <Alert.Content>
                                <Alert.Description>
                                    The GraphML export is a prototype: it contains the nodes with their position and size and the edges between them,
                                    but not the edge labels. The JSON export contains the complete diagram.
                                </Alert.Description>
                            </Alert.Content>
                        </Alert>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button
                            variant="primary"
                            onPress={() => downloadTextFile(toGraphML(getDiagram()), toFileName(label, 'graphml'), 'application/xml')}
                        >
                            <FontAwesomeIcon icon={faDownload} /> GraphML
                        </Button>
                        <Button
                            variant="secondary"
                            onPress={() => downloadTextFile(toJSON(getDiagram()), toFileName(label, 'json'), 'application/json')}
                        >
                            <FontAwesomeIcon icon={faDownload} /> JSON
                        </Button>
                        <Button variant="secondary" onPress={onClose}>
                            Close
                        </Button>
                    </Modal.Footer>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default ExportDiagramDialog;
