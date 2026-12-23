import { createContext } from 'react';

/**
 * Forces edit mode for the subtree, ignoring the `?isEditMode` param.
 * `null` (the default) leaves the decision to the URL.
 */
const EditModeContext = createContext<boolean | null>(null);

export default EditModeContext;
