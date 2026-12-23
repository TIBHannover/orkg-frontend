import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

import { OptionType } from '@/components/Autocomplete/types';
import NewClassConfirmationModal, { type NewClassValues } from '@/components/ConfirmationModal/NewClassConfirmationModal';
import { Class } from '@/services/backend/types';

type ConfirmClassProps = {
    label: string;
    uri?: string;
    showParentField?: boolean;
    /** Extra options of the parent class field. */
    parentClassOptions?: OptionType[];
};

const render = <T,>(renderModal: (onClose: (result: T | false) => void) => ReactElement): Promise<T | false> =>
    new Promise((resolve) => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        const handleResolve = (result: T | false) => {
            root.unmount();
            if (container.parentNode) {
                container.parentNode.removeChild(container);
            }
            resolve(result);
        };

        root.render(renderModal(handleResolve));
    });

/**
 * Asks the user to confirm a new class. By default the class is created and resolved; with
 * `defer: true` nothing is written and the dialog resolves to the values the user entered.
 */
function confirm(props: ConfirmClassProps & { defer: true }): Promise<NewClassValues | false>;
function confirm(props: ConfirmClassProps & { defer?: false }): Promise<Class | false>;
function confirm({ defer, ...props }: ConfirmClassProps & { defer?: boolean }): Promise<NewClassValues | Class | false> {
    if (defer) {
        return render<NewClassValues>((onClose) => <NewClassConfirmationModal {...props} defer onClose={onClose} />);
    }
    return render<Class>((onClose) => <NewClassConfirmationModal {...props} onClose={onClose} />);
}

export default confirm;
