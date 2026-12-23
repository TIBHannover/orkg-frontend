import { Input, TextArea, TextField } from '@heroui/react';
import { FC, ReactNode } from 'react';

import type { FieldIssue } from '@/components/Templates/TemplateEditor/Inspector/FieldIssueText/FieldIssueText';
import InspectorField from '@/components/Templates/TemplateEditor/Inspector/InspectorField/InspectorField';

type InspectorTextFieldProps = {
    label: ReactNode;
    /** Ties the label to the input; also the input's own id. */
    id: string;
    value: string;
    onChange: (value: string) => void;
    /** The value can be read and copied but not changed. */
    isReadOnly?: boolean;
    hint?: string;
    /** Shown under the input; an error also marks the input invalid. */
    issue?: FieldIssue;
    /** Marks the input invalid without a text of its own, when the message is shown once for several inputs. */
    isInvalid?: boolean;
    placeholder?: string;
    maxLength?: number;
    /** Renders a TextArea instead of an Input. */
    multiline?: boolean;
    className?: string;
    /** Id of a text outside this field that explains its invalid state. */
    describedBy?: string;
};

/**
 * A labelled text input of the inspector forms: the `InspectorField` chrome, the controlled
 * `TextField` and its `Input`/`TextArea`, which every text setting of a template or a property shares.
 */
const InspectorTextField: FC<InspectorTextFieldProps> = ({
    label,
    id,
    value,
    onChange,
    isReadOnly,
    hint,
    issue,
    isInvalid,
    placeholder,
    maxLength,
    multiline = false,
    className,
    describedBy,
}) => {
    const issueId = issue ? `${id}-issue` : undefined;
    const inputProps = { id, placeholder, maxLength, className, 'aria-describedby': issueId ?? describedBy };

    return (
        <InspectorField label={label} htmlFor={id} hint={hint} issue={issue} issueId={issueId}>
            <TextField
                fullWidth
                value={value}
                onChange={onChange}
                isReadOnly={isReadOnly}
                isInvalid={isInvalid ?? issue?.level === 'error'}
                aria-label={typeof label === 'string' ? label : undefined}
            >
                {multiline ? <TextArea {...inputProps} rows={3} /> : <Input {...inputProps} />}
            </TextField>
        </InspectorField>
    );
};

export default InspectorTextField;
