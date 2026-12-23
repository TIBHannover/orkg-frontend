import { parseAsBoolean, useQueryState } from 'nuqs';
import { useContext } from 'react';

import useAuthentication from '@/components/hooks/useAuthentication';
import EditModeContext from '@/components/Utils/EditModeContext/EditModeContext';

const useIsEditMode = () => {
    const forcedEditMode = useContext(EditModeContext);
    const { status } = useAuthentication();
    // hooks must run unconditionally; the URL param only applies when nothing forces the mode
    const [isEditMode, setIsEditMode] = useQueryState('isEditMode', parseAsBoolean.withDefault(false));

    const toggleIsEditMode = (newValue: boolean | undefined = undefined) => {
        if (forcedEditMode !== null) {
            return;
        }
        setIsEditMode(newValue === undefined ? !isEditMode : newValue);
    };

    if (forcedEditMode !== null) {
        return { isEditMode: forcedEditMode, toggleIsEditMode };
    }

    if (isEditMode) {
        if (status === 'unauthenticated') {
            toggleIsEditMode();
        }
    }

    return { isEditMode, toggleIsEditMode };
};

export default useIsEditMode;
