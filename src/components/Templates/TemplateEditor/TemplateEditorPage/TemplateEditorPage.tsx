'use client';

import { FC, ReactNode } from 'react';

import useAuthentication from '@/components/hooks/useAuthentication';
import EditorLoading from '@/components/Templates/TemplateEditor/EditorLoading/EditorLoading';
import Unauthorized from '@/components/Unauthorized/Unauthorized';
import EditModeContext from '@/components/Utils/EditModeContext/EditModeContext';

type TemplateEditorPageProps = {
    children: ReactNode;
};

/** The frame of a full-page template editor (`/templates/new`, `/templates/:id/edit`): signed-in users only, already editing. */
const TemplateEditorPage: FC<TemplateEditorPageProps> = ({ children }) => {
    const { user, status } = useAuthentication();

    // the session is not known yet: `user` is null for a signed-in user too
    if (status === 'loading') {
        return <EditorLoading />;
    }

    if (!user) {
        return <Unauthorized />;
    }

    // canEdit is isEditMode && !locked; the canvas is the whole page, so it is always editing, whatever the URL says
    return (
        <EditModeContext value={true}>
            <div className="h-full">{children}</div>
        </EditModeContext>
    );
};

export default TemplateEditorPage;
