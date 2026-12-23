'use client';

import { toast } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { FC, useEffect, useRef } from 'react';

import InternalServerError from '@/app/error';
import NotFound from '@/app/not-found';
import useAuthentication from '@/components/hooks/useAuthentication';
import EditorLoading from '@/components/Templates/TemplateEditor/EditorLoading/EditorLoading';
import { SYSTEM_TEMPLATE_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import TemplateWorkspace from '@/components/Templates/TemplateEditor/TemplateWorkspace/TemplateWorkspace';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type ExistingTemplateEditorProps = {
    id: string;
};

/** The canvas, full page, for a stored template. Back leads to the template page. */
const ExistingTemplateEditor: FC<ExistingTemplateEditorProps> = ({ id }) => {
    const { draft, isLocked } = useTemplateDraft();
    const { isLoadingRoot, hasFailed, statusCode } = useTemplateEditorStatus();
    const { status: authStatus } = useAuthentication();
    const router = useRouter();
    const templateHref = reverse(ROUTES.TEMPLATE, { id });
    const label = draft?.label ?? '';

    useEffect(() => {
        document.title = `${label ? `${label} - ` : ''}Edit template - ORKG`;
    }, [label]);

    // a system template is read-only for everyone but curators: send them back once the session is known
    const didLeaveRef = useRef(false);
    useEffect(() => {
        if (isLocked && authStatus === 'authenticated' && !didLeaveRef.current) {
            didLeaveRef.current = true;
            toast.warning(SYSTEM_TEMPLATE_MESSAGE);
            router.replace(templateHref);
        }
    }, [isLocked, authStatus, router, templateHref]);

    if (!isLoadingRoot && hasFailed) {
        return statusCode === 500 ? <InternalServerError error={new Error('Loading template failed')} /> : <NotFound />;
    }
    if (isLoadingRoot || !draft) {
        return <EditorLoading>Loading the template…</EditorLoading>;
    }
    return <TemplateWorkspace backHref={templateHref} backLabel="Back to template" />;
};

export default ExistingTemplateEditor;
