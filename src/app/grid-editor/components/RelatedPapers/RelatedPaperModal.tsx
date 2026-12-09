import { Modal } from '@heroui/react';
import React from 'react';

import { RelatedPaper } from '@/services/orkgAsk/types';

interface RelatedPaperModalProps {
    isOpen: boolean;
    toggle: () => void;
    paper: RelatedPaper | undefined;
}

const RelatedPaperModal: React.FC<RelatedPaperModalProps> = ({ isOpen, toggle, paper }) => (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={toggle}>
        <Modal.Container size="lg">
            <Modal.Dialog>
                <Modal.CloseTrigger />
                <Modal.Header>
                    <Modal.Heading>Paper details</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                    <h5 className="font-semibold mb-3">{paper?.title}</h5>
                    {(paper?.year || paper?.doi) && (
                        <p className="text-sm text-muted mb-3 flex flex-wrap gap-x-3">
                            {paper.year && <span>{paper.year}</span>}
                            {paper.doi && (
                                <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noreferrer">
                                    https://doi.org/{paper.doi}
                                </a>
                            )}
                        </p>
                    )}
                    {paper?._abstract && (
                        <p className="text-sm leading-relaxed text-foreground">
                            <strong className="block mb-1 text-muted">Abstract</strong>
                            {paper._abstract}
                        </p>
                    )}
                </Modal.Body>
            </Modal.Dialog>
        </Modal.Container>
    </Modal.Backdrop>
);

export default RelatedPaperModal;
