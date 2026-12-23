import { Button, Kbd, Modal } from '@heroui/react';
import { FC } from 'react';

type HelpDialogProps = {
    onClose: () => void;
};

const key = (label: string) => (
    <Kbd>
        <Kbd.Content>{label}</Kbd.Content>
    </Kbd>
);

/** How to use the diagram editor. */
const HelpDialog: FC<HelpDialogProps> = ({ onClose }) => (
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
                    <Modal.Heading>ORKG Diagram</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                    <p>This is a basic editor that uses ORKG entities to create a diagram.</p>
                    <h5 className="mt-4 mb-2 text-base font-semibold">How to?</h5>
                    <ul className="list-disc space-y-2 ps-5">
                        <li>
                            <b>Add a node:</b> {key('Right-click')} the canvas and choose <i>Add node here</i>, or use the <i>Add node</i> button.
                            Select an ORKG resource or type a label of your own.
                        </li>
                        <li>
                            <b>Add an edge:</b> drag from the point at the bottom of a node (the <i>source</i>) to the point at the top of another
                            node (the <i>target</i>), then choose an ORKG property or leave the edge unlabeled.
                        </li>
                        <li>
                            <b>Edit a node, an edge or a group:</b> {key('Double-click')} it, or {key('Right-click')} it to open its menu.
                        </li>
                        <li>
                            <b>Select several nodes:</b> hold{' '}
                            <Kbd>
                                <Kbd.Abbr keyValue="shift" />
                            </Kbd>{' '}
                            and drag over the canvas, or hold {key('Ctrl')} / {key('⌘')} and click the nodes.
                        </li>
                        <li>
                            <b>Create a group:</b> select two or more nodes and use <i>Group nodes</i> in the toolbar above the selection (or in the{' '}
                            {key('Right-click')} menu). A group always wraps its nodes.
                        </li>
                        <li>
                            <b>Change a group:</b> drag a node onto a group to add it, and drag it out of its group to remove it; the highlighted
                            group is the one the node will belong to. <i>Ungroup</i> removes the group and keeps its nodes.
                        </li>
                        <li>
                            <b>Delete:</b> select nodes or edges and press {key('Backspace')} or {key('Delete')}, or use the {key('Right-click')}{' '}
                            menu.
                        </li>
                    </ul>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onPress={onClose}>
                        Close
                    </Button>
                </Modal.Footer>
            </Modal.Dialog>
        </Modal.Container>
    </Modal.Backdrop>
);

export default HelpDialog;
