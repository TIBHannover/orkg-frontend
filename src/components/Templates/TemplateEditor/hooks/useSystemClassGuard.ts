import { toast } from '@heroui/react';
import { useCallback } from 'react';

import { targetClassProblem } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';

/**
 * Whether the current user may give a template the given target class: literal datatypes never
 * get a template (their values are literals), system classes are for curators.
 */
const useSystemClassGuard = () => {
    const isCurationAllowed = useEditorSelector(({ derived }) => derived.isCurationAllowed);

    /** The reason the class cannot be the target class of a template, or null when it can. */
    const classProblem = useCallback((classId?: string | null) => targetClassProblem(classId, isCurationAllowed), [isCurationAllowed]);

    /** True when the class may be used; otherwise explains why not and returns false. */
    const canUseClass = useCallback(
        (classId?: string | null) => {
            const problem = classProblem(classId);
            if (problem) {
                toast.warning(problem);
                return false;
            }
            return true;
        },
        [classProblem],
    );

    return { classProblem, canUseClass };
};

export default useSystemClassGuard;
