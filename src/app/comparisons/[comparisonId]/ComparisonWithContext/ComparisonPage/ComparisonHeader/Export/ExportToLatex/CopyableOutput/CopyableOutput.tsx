import { faClipboard } from '@fortawesome/free-regular-svg-icons';
import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, TextArea } from '@heroui/react';
import { ReactNode } from 'react';

import useCopyWithFeedback from '@/components/hooks/useCopyWithFeedback';

type CopyableOutputProps = {
    label: string;
    value?: string;
    isLoading?: boolean;
    children?: ReactNode;
};

const CopyableOutput = ({ label, value = '', isLoading = false, children }: CopyableOutputProps) => {
    const { isCopied, copy } = useCopyWithFeedback();

    return (
        <>
            <TextArea aria-label={label} fullWidth readOnly rows={15} value={isLoading ? 'Loading...' : value} className="font-mono text-sm" />
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-2">{children}</div>
                <Button variant="primary" size="sm" isDisabled={isLoading || !value} onPress={() => copy(value)}>
                    <FontAwesomeIcon icon={isCopied ? faCheck : faClipboard} className="mr-1" /> {isCopied ? 'Copied!' : 'Copy to clipboard'}
                </Button>
            </div>
        </>
    );
};

export default CopyableOutput;
