import { FC } from 'react';

import type { ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';

export type FieldIssue = Pick<ValidationIssue, 'level' | 'message'>;

type FieldIssueTextProps = {
    issue: FieldIssue;
    /** For the `aria-describedby` of the input the issue is about. */
    id?: string;
};

/** The message of a validation issue under the field it concerns, in the colour of its level. */
const FieldIssueText: FC<FieldIssueTextProps> = ({ issue, id }) => (
    <p id={id} className={`m-0 text-xs ${issue.level === 'error' ? 'text-danger' : 'text-warning'}`}>
        {issue.message}
    </p>
);

export default FieldIssueText;
