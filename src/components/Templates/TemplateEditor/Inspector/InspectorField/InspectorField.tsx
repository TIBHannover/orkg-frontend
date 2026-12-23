import { Label } from '@heroui/react';
import { FC, ReactNode } from 'react';

import FieldIssueText, { type FieldIssue } from '@/components/Templates/TemplateEditor/Inspector/FieldIssueText/FieldIssueText';

type InspectorFieldProps = {
    label: ReactNode;
    htmlFor?: string;
    children: ReactNode;
    hint?: string;
    /** Shown under the field in the colour of its level, above the hint. */
    issue?: FieldIssue;
    /** Id of the issue text, for the `aria-describedby` of the input. */
    issueId?: string;
};

/** A labelled field of the inspector forms. */
const InspectorField: FC<InspectorFieldProps> = ({ label, htmlFor, children, hint, issue, issueId }) => (
    <div className="flex flex-col gap-1">
        <Label htmlFor={htmlFor}>{label}</Label>
        {children}
        {issue && <FieldIssueText issue={issue} id={issueId} />}
        {hint && <p className="m-0 text-xs text-muted">{hint}</p>}
    </div>
);

export default InspectorField;
