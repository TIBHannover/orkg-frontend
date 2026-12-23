import { faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Handle, Position } from '@xyflow/react';
import { FC, useState } from 'react';

import DescriptionPopover from '@/components/DescriptionPopover/DescriptionPopover';
import ClassPicker from '@/components/Templates/TemplateEditor/ClassPicker/ClassPicker';
import { targetHandleId } from '@/components/Templates/TemplateEditor/helpers/canvasGraph';
import { isPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import useOverlayPortalTarget from '@/components/Templates/TemplateEditor/hooks/useOverlayPortalTarget';
import useSystemClassGuard from '@/components/Templates/TemplateEditor/hooks/useSystemClassGuard';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import PendingMarker from '@/components/Templates/TemplateEditor/PendingMarker/PendingMarker';
import { ENTITIES } from '@/constants/graphSettings';

type TargetClassRowProps = {
    templateId: string;
    /** The node is on screen (see `TemplateNode`): only then does the class get its popover. */
    isNodeShown: boolean;
};

/** The class this template describes; the left port other templates' properties connect to. */
const TargetClassRow: FC<TargetClassRowProps> = ({ templateId, isNodeShown }) => {
    const { draft, update, canEdit } = useTemplateDraft(templateId);
    const { canUseClass } = useSystemClassGuard();
    const [isEditing, setIsEditing] = useState(false);
    const { ref: portalRef, portalTarget } = useOverlayPortalTarget();

    if (!draft) {
        return null;
    }
    const { targetClass } = draft;

    return (
        <div className="relative flex items-center gap-2 border-b border-border bg-secondary-darker/90 px-3 py-1.5 text-sm text-surface">
            <Handle
                type="target"
                position={Position.Left}
                id={targetHandleId(templateId)}
                isConnectableStart={false}
                className="!-left-[7px] !size-3 !rounded-full !border-2 !border-secondary-darker !bg-accent"
                title="Connect a property here"
            />
            <span className="shrink-0 text-xs uppercase tracking-wide opacity-70">Class</span>
            {isEditing ? (
                <div ref={portalRef} className="nodrag nopan nowheel min-w-0 grow text-foreground">
                    <ClassPicker
                        value={targetClass}
                        onChange={(cls) => {
                            if (cls && canUseClass(cls.id)) {
                                update({ targetClass: cls });
                            }
                            setIsEditing(false);
                        }}
                        autoFocus
                        size="sm"
                        onBlur={() => setIsEditing(false)}
                        menuPortalTarget={portalTarget}
                    />
                </div>
            ) : (
                <>
                    <span className="min-w-0 grow truncate font-medium">
                        {targetClass && isPendingRef(targetClass) && (
                            <>
                                {targetClass.label} <PendingMarker entity={targetClass} />
                            </>
                        )}
                        {targetClass && !isPendingRef(targetClass) && (
                            <DescriptionPopover id={targetClass.id} _class={ENTITIES.CLASS} showURL disabled={!isNodeShown}>
                                {targetClass.label}
                            </DescriptionPopover>
                        )}
                        {!targetClass && <span className="italic opacity-70">No target class</span>}
                    </span>
                    {canEdit && (
                        <button
                            type="button"
                            className="nodrag shrink-0 rounded px-1 text-xs opacity-70 hover:bg-white/10 hover:opacity-100"
                            onClick={() => setIsEditing(true)}
                            aria-label="Change target class"
                        >
                            <FontAwesomeIcon icon={faPen} />
                        </button>
                    )}
                </>
            )}
        </div>
    );
};

export default TargetClassRow;
