import { faCircleCheck, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Chip, ListBox, Popover } from '@heroui/react';
import pluralize from 'pluralize';
import { useState } from 'react';

import { selectionForIssue } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { ValidationIssue } from '@/components/Templates/TemplateEditor/helpers/types';
import useAutoLayout from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';

/** Lists every validation issue on the canvas; picking one selects the offending template or property. */
const ProblemsPopover = () => {
    const { issues, select, templates } = useTemplateEditor();
    const { focusTemplate } = useAutoLayout();
    const [isOpen, setIsOpen] = useState(false);
    const errors = issues.filter((issue) => issue.level === 'error');
    const warnings = issues.filter((issue) => issue.level === 'warning');

    const goTo = (issue: ValidationIssue) => {
        select(selectionForIssue(issue));
        focusTemplate(issue.templateId);
        setIsOpen(false);
    };

    if (issues.length === 0) {
        return (
            <Chip size="sm" variant="soft" color="success" className="gap-1" data-tour="problems">
                <FontAwesomeIcon icon={faCircleCheck} /> No problems
            </Chip>
        );
    }

    return (
        <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
            {/* a Button is the trigger by itself: inside a Popover.Trigger it would be a button in a button */}
            <Button
                size="sm"
                variant="ghost"
                className={`!h-8 gap-1 ${errors.length ? 'text-danger' : 'text-warning'}`}
                aria-label="Problems"
                data-tour="problems"
            >
                <FontAwesomeIcon icon={faTriangleExclamation} />
                {errors.length > 0 ? pluralize('problem', errors.length, true) : pluralize('warning', warnings.length, true)}
            </Button>
            <Popover.Content placement="bottom">
                <Popover.Dialog className="max-h-[50vh] w-[360px] overflow-auto p-1">
                    <ListBox aria-label="Problems" onAction={(key) => goTo(issues[Number(String(key).split(':')[0])])}>
                        {issues.map((issue, index) => (
                            <ListBox.Item
                                key={`${issue.templateId}:${issue.propertyKey ?? ''}:${issue.code}`}
                                id={`${index}:${issue.code}`}
                                textValue={issue.message}
                            >
                                <div className="flex items-start gap-2 py-0.5">
                                    <FontAwesomeIcon
                                        icon={faTriangleExclamation}
                                        className={`mt-0.5 shrink-0 ${issue.level === 'error' ? 'text-danger' : 'text-warning'}`}
                                    />
                                    <div className="min-w-0">
                                        <div className="text-sm">{issue.message}</div>
                                        <div className="truncate text-xs text-muted">{getTemplateLabel(templates[issue.templateId])}</div>
                                    </div>
                                </div>
                            </ListBox.Item>
                        ))}
                    </ListBox>
                </Popover.Dialog>
            </Popover.Content>
        </Popover>
    );
};

export default ProblemsPopover;
