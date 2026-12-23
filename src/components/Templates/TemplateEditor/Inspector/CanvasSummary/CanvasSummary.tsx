import { faCircle, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import pluralize from 'pluralize';

import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import { hasErrors } from '@/components/Templates/TemplateEditor/helpers/validateTemplateDraft';
import useAutoLayout from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import UnsavedChangesDot from '@/components/Templates/TemplateEditor/UnsavedChangesDot/UnsavedChangesDot';

/** What the inspector shows when nothing is selected: the templates on the canvas, each a way in. */
const CanvasSummary = () => {
    const { templates, rootId, dirtyIds, issuesByTemplate, select } = useTemplateEditor();
    const { focusTemplate } = useAutoLayout();
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);

    const goTo = (id: string) => {
        select({ kind: 'template', id });
        focusTemplate(id);
    };

    return (
        <div className="flex flex-col gap-3 p-3 text-sm">
            <p className="m-0 text-xs text-muted">
                {isEditMode
                    ? 'Pick a template here, or a template or a property on the canvas, to edit its details.'
                    : 'Pick a template here, or a template or a property on the canvas, to see its details.'}
            </p>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Templates on the canvas">
                {Object.values(templates).map((draft) => {
                    const problems = issuesByTemplate[draft.id] ?? [];
                    return (
                        <li key={draft.id}>
                            <button
                                type="button"
                                onClick={() => goTo(draft.id)}
                                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-surface-secondary"
                            >
                                <FontAwesomeIcon
                                    icon={faCircle}
                                    className={`text-[8px] ${draft.id === rootId ? 'text-secondary-solid' : 'text-secondary-darker'}`}
                                />
                                <span className={`min-w-0 grow truncate ${draft.label ? '' : 'italic text-muted'}`}>{getTemplateLabel(draft)}</span>
                                <span className="shrink-0 text-xs text-muted">{pluralize('property', draft.properties.length, true)}</span>
                                {dirtyIds.includes(draft.id) && <UnsavedChangesDot />}
                                {problems.length > 0 && (
                                    <FontAwesomeIcon
                                        icon={faTriangleExclamation}
                                        className={`shrink-0 ${hasErrors(problems) ? 'text-danger' : 'text-warning'}`}
                                    />
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default CanvasSummary;
