import { faLightbulb, faTimes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import { useLocalStorage } from 'react-use';

import { TEMPLATE_EDITOR_TIP_DISMISSED_KEY } from '@/constants/localStorageKeys';

/** First-use tip shown above an empty template. */
const EmptyCanvasHint = () => {
    const [dismissed = false, setDismissed] = useLocalStorage<boolean>(TEMPLATE_EDITOR_TIP_DISMISSED_KEY, false);

    if (dismissed) {
        return null;
    }

    return (
        <div className="nodrag nopan flex max-w-[520px] items-start gap-3 rounded-lg border border-border bg-surface/95 px-4 py-3 text-sm shadow-md backdrop-blur">
            <FontAwesomeIcon icon={faLightbulb} className="mt-0.5 text-warning" />
            <div className="flex flex-col gap-1">
                <span className="font-medium">Build your template on the canvas</span>
                <ul className="list-disc space-y-0.5 pl-4 text-muted">
                    <li>Add a property from the row at the bottom of the template.</li>
                    <li>Click a chip on a row to change its property, value type or cardinality.</li>
                    <li>Drag the port on the right of a property to another template to use that template as its type.</li>
                </ul>
            </div>
            <Button isIconOnly size="sm" variant="ghost" aria-label="Dismiss tip" onPress={() => setDismissed(true)} className="-mr-2 -mt-1 shrink-0">
                <FontAwesomeIcon icon={faTimes} />
            </Button>
        </div>
    );
};

export default EmptyCanvasHint;
