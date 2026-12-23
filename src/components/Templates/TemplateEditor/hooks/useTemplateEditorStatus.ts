import { useContext } from 'react';

import { TemplateEditorStatusContext } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';
import { getStatusCode } from '@/services/backend/problemDetails';

const useTemplateEditorStatus = () => {
    const status = useContext(TemplateEditorStatusContext);
    if (!status) {
        throw new Error('useTemplateEditorStatus must be used inside a TemplateEditorProvider');
    }
    return {
        ...status,
        hasFailed: !!status.rootError,
        statusCode: status.rootError ? getStatusCode(status.rootError) : undefined,
    };
};

export default useTemplateEditorStatus;
