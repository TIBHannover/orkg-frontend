import { faExternalLinkAlt, faLock, faMinus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip, Input, TextField, Tooltip } from '@heroui/react';
import Link from 'next/link';
import { FC, useState } from 'react';

import { SYSTEM_TEMPLATE_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import useCollapseTemplate from '@/components/Templates/TemplateEditor/hooks/useCollapseTemplate';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import UnsavedChangesDot from '@/components/Templates/TemplateEditor/UnsavedChangesDot/UnsavedChangesDot';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type NodeHeaderProps = {
    templateId: string;
    isRoot: boolean;
};

const NodeHeader: FC<NodeHeaderProps> = ({ templateId, isRoot }) => {
    const { draft, update, issues, canEdit, isLocked, isDirty, saveError } = useTemplateDraft(templateId);
    const { collapse } = useCollapseTemplate();
    const [isRenaming, setIsRenaming] = useState(false);
    const [renameValue, setRenameValue] = useState('');

    if (!draft) {
        return null;
    }

    const startRename = () => {
        if (!canEdit) {
            return;
        }
        setRenameValue(draft.label);
        setIsRenaming(true);
    };

    const commitRename = () => {
        if (renameValue.trim() && renameValue !== draft.label) {
            update({ label: renameValue.trim() });
        }
        setIsRenaming(false);
    };

    const errorCount = issues.filter((issue) => issue.level === 'error').length;
    const problems = issues.filter((issue) => !issue.propertyKey);

    return (
        <div
            className={`flex items-center gap-2 rounded-t-md px-3 py-2 text-white ${isRoot ? 'bg-secondary-solid' : 'bg-secondary-darker'}`}
            onDoubleClick={startRename}
        >
            {isRenaming ? (
                <TextField
                    value={renameValue}
                    onChange={setRenameValue}
                    aria-label="Template name"
                    className="nodrag nopan min-w-0 grow"
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            commitRename();
                        } else if (event.key === 'Escape') {
                            setIsRenaming(false);
                        }
                    }}
                >
                    <Input autoFocus onBlur={commitRename} className="!h-7 !bg-white/90 !text-foreground text-sm" />
                </TextField>
            ) : (
                <Tooltip delay={600}>
                    {/* the trigger wraps its child in a div that is the flex item: it takes the sizing, the label wraps inside it */}
                    <Tooltip.Trigger className="min-w-0 grow">
                        <span
                            className={`block break-words font-semibold ${canEdit ? 'cursor-text' : ''}`}
                            title={canEdit ? 'Double-click to rename' : undefined}
                        >
                            {draft.label || <span className="italic opacity-70">Untitled template</span>}
                        </span>
                    </Tooltip.Trigger>
                    <Tooltip.Content>{canEdit ? `${draft.label || 'Untitled'} — double-click to rename` : draft.label}</Tooltip.Content>
                </Tooltip>
            )}
            {draft.isNew && (
                <Chip size="sm" variant="soft" color="warning" className="shrink-0">
                    New
                </Chip>
            )}
            {isDirty && !draft.isNew && <UnsavedChangesDot />}
            {(issues.length > 0 || saveError) && (
                <Tooltip delay={0}>
                    <Tooltip.Trigger>
                        <span
                            className={`inline-flex shrink-0 items-center gap-1 text-xs ${errorCount > 0 || saveError ? 'text-danger-300' : 'text-warning-300'}`}
                        >
                            <FontAwesomeIcon icon={faTriangleExclamation} />
                            {issues.length || ''}
                        </span>
                    </Tooltip.Trigger>
                    <Tooltip.Content>
                        <ul className="max-w-[260px] list-disc pl-4 text-xs">
                            {saveError && <li>{saveError}</li>}
                            {problems.map((issue) => (
                                <li key={issue.code + issue.message}>{issue.message}</li>
                            ))}
                            {issues.length - problems.length > 0 && <li>{issues.length - problems.length} property issue(s)</li>}
                        </ul>
                    </Tooltip.Content>
                </Tooltip>
            )}
            {isLocked && (
                <Tooltip delay={0}>
                    <Tooltip.Trigger>
                        <span className="shrink-0 text-white/80" role="img" aria-label="System template">
                            <FontAwesomeIcon icon={faLock} className="text-xs" />
                        </span>
                    </Tooltip.Trigger>
                    <Tooltip.Content>{SYSTEM_TEMPLATE_MESSAGE}</Tooltip.Content>
                </Tooltip>
            )}
            {!isRoot && (
                <Tooltip delay={300}>
                    <Tooltip.Trigger>
                        <button
                            type="button"
                            className="nodrag shrink-0 text-white/80 hover:text-white"
                            aria-label="Collapse template"
                            onClick={() => collapse(templateId)}
                        >
                            <FontAwesomeIcon icon={faMinus} className="text-xs" />
                        </button>
                    </Tooltip.Trigger>
                    <Tooltip.Content>Collapse: hide this template and what only it links to</Tooltip.Content>
                </Tooltip>
            )}
            {!draft.isNew && !isRoot && (
                <Tooltip delay={300}>
                    <Tooltip.Trigger>
                        <Link
                            href={reverse(ROUTES.TEMPLATE, { id: templateId })}
                            target="_blank"
                            className="nodrag shrink-0 text-white/80 hover:text-white"
                            aria-label="Open template page"
                        >
                            <FontAwesomeIcon icon={faExternalLinkAlt} className="text-xs" />
                        </Link>
                    </Tooltip.Trigger>
                    <Tooltip.Content>Open the template page</Tooltip.Content>
                </Tooltip>
            )}
        </div>
    );
};

export default NodeHeader;
