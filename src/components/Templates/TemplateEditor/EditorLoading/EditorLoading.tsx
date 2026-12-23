import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FC, ReactNode } from 'react';

type EditorLoadingProps = {
    children?: ReactNode;
};

/** What a full-page template editor shows while its session, its template or its analysis loads. */
const EditorLoading: FC<EditorLoadingProps> = ({ children = 'Loading…' }) => (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
        <FontAwesomeIcon icon={faSpinner} spin /> {children}
    </div>
);

export default EditorLoading;
