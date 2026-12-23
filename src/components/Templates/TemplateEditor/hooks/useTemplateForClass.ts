import useSWR from 'swr';

import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { CLASSES } from '@/constants/graphSettings';
import { getTemplates, templatesUrl } from '@/services/backend/templates';

/** Looks up the (single) template that describes a class; "any resource", empty ids and classes not created yet are never looked up. */
const useTemplateForClass = (classId?: string | null) => {
    const isEnabled = !!classId && classId !== CLASSES.RESOURCE && !isTemporaryId(classId);
    const { data, isLoading } = useSWR(
        isEnabled ? [{ targetClass: classId, size: 1 }, templatesUrl, 'getTemplates'] : null,
        ([params]) => getTemplates(params),
        { shouldRetryOnError: false },
    );

    return {
        template: data?.content[0] ?? null,
        isLoading: isEnabled && isLoading,
    };
};

export default useTemplateForClass;
