import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Disclosure } from '@heroui/react';
import pluralize from 'pluralize';
import { FC, ReactNode, useId, useState } from 'react';

import type { ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';
import { hasErrors } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';

type InspectorSectionProps = {
    title: string;
    /** The issues reported inside the section; the title carries their number. */
    issues?: ValidationIssue[];
    /** Lets the section fold away, open or closed at first; `summary` stands in for the content while it is closed. */
    collapsible?: { defaultExpanded: boolean; summary?: string };
    children: ReactNode;
};

const TITLE_CLASSES = 'text-base font-semibold text-foreground';

/** A titled group of fields in the inspector forms. */
const InspectorSection: FC<InspectorSectionProps> = ({ title, issues = [], collapsible, children }) => {
    const titleId = useId();
    const [isExpanded, setIsExpanded] = useState(collapsible?.defaultExpanded ?? true);
    const issueLabel = pluralize('problem', issues.length, true);

    const heading = (
        <>
            <span id={titleId} className={TITLE_CLASSES}>
                {title}
            </span>
            {issues.length > 0 && (
                <span className={`inline-flex items-center gap-1 text-xs ${hasErrors(issues) ? 'text-danger' : 'text-warning'}`} title={issueLabel}>
                    <FontAwesomeIcon icon={faTriangleExclamation} />
                    <span aria-hidden>{issues.length}</span>
                    <span className="sr-only">{issueLabel}</span>
                </span>
            )}
        </>
    );

    return (
        <section aria-labelledby={titleId} className="border-b border-border px-3 py-4 last:border-b-0">
            {collapsible ? (
                <Disclosure isExpanded={isExpanded} onExpandedChange={setIsExpanded}>
                    <Disclosure.Heading level={4} className="m-0">
                        <Button slot="trigger" variant="ghost" size="sm" className="-mx-2 !h-7 w-[calc(100%+1rem)] justify-start gap-2 px-2">
                            {heading}
                            {!isExpanded && collapsible.summary && (
                                <span className="min-w-0 truncate text-xs font-normal text-muted">{collapsible.summary}</span>
                            )}
                            <Disclosure.Indicator className="ml-auto text-muted" />
                        </Button>
                    </Disclosure.Heading>
                    {/* the content clips what overflows it: it is widened by the padding of its body, which leaves the focus rings their room */}
                    <Disclosure.Content className="-mx-2 -mb-2">
                        <Disclosure.Body className="flex flex-col gap-3 pt-1">{children}</Disclosure.Body>
                    </Disclosure.Content>
                </Disclosure>
            ) : (
                <div className="flex flex-col gap-3">
                    <h4 className="m-0 flex min-h-7 items-center gap-2">{heading}</h4>
                    {children}
                </div>
            )}
        </section>
    );
};

export default InspectorSection;
