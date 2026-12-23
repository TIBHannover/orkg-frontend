'use client';

import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Alert, Button } from '@heroui/react';
import { FC } from 'react';

import Confirm from '@/components/Confirmation/Confirmation';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import { selectIsDirty } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

/**
 * Says that the drafts on the canvas come from the browser storage rather than from the backend,
 * and offers to throw them away. Shown until the drafts are saved (or reset).
 */
const RestoredDraftBanner: FC = () => {
    const { isRestored, resetDrafts } = useTemplateEditorStatus();
    // the restored drafts are gone once they are saved, so the banner goes with them
    const isDirty = useEditorSelector(selectIsDirty);

    if (!isRestored || !isDirty) {
        return null;
    }

    const onReset = async () => {
        const confirmed = await Confirm({
            title: 'Reset this template?',
            message: 'The unsaved changes kept in this browser will be thrown away and the editor will start over.',
            proceedLabel: 'Reset',
            cancelLabel: 'Keep the draft',
        });
        if (confirmed) {
            resetDrafts();
        }
    };

    return (
        <Alert status="accent" className="rounded-none border-x-0 border-t-0">
            <Alert.Indicator />
            <Alert.Content>
                <Alert.Title>Unsaved draft restored</Alert.Title>
                <Alert.Description>
                    This template is loaded from your browser storage. If you want to remove it, click <i>Reset</i>.
                </Alert.Description>
            </Alert.Content>
            <Button size="sm" variant="secondary" className="!h-8 shrink-0" onPress={onReset}>
                <FontAwesomeIcon icon={faRotateLeft} /> Reset
            </Button>
        </Alert>
    );
};

export default RestoredDraftBanner;
