import { useCallback, useState } from 'react';

import overlayPortalRoot from '@/components/FloatingUI/overlayPortalRoot';

/**
 * Where the react-select menu (`menuPortalTarget`) of a picker on the canvas must be portaled: the
 * dialog hosting it, for the reasons `overlayPortalRoot` gives, else the body. Attach `ref` to an
 * element rendered next to the picker.
 */
const useOverlayPortalTarget = () => {
    const [portalTarget, setPortalTarget] = useState<HTMLElement | undefined>(undefined);

    const ref = useCallback((element: HTMLElement | null) => {
        if (element) {
            setPortalTarget(overlayPortalRoot(element) ?? document.body);
        }
    }, []);

    return { ref, portalTarget };
};

export default useOverlayPortalTarget;
