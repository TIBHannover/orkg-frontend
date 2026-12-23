import { FC, useEffect } from 'react';

import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import type { ClassLookupStatus } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';

type ClassTemplateResolverProps = {
    classId: string;
    /** Reports the lookup's status while mounted; `null` once unmounted. */
    onStatusChange: (classId: string, status: ClassLookupStatus | null) => void;
};

/** Looks up the template of one class (under the cache entry the rows use as well) and hydrates it into the editor. */
const ClassTemplateResolver: FC<ClassTemplateResolverProps> = ({ classId, onStatusChange }) => {
    const { dispatch } = useEditorStore();
    const { template, isLoading } = useTemplateForClass(classId);

    useEffect(() => {
        if (template) {
            dispatch({ type: 'template/hydrate', template });
        }
    }, [template, dispatch]);

    let status: ClassLookupStatus = 'none';
    if (isLoading) {
        status = 'loading';
    } else if (template) {
        status = 'found';
    }
    useEffect(() => {
        onStatusChange(classId, status);
        return () => onStatusChange(classId, null);
    }, [classId, status, onStatusChange]);

    return null;
};

export default ClassTemplateResolver;
