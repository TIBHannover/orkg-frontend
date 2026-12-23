import type { XYPosition } from '@xyflow/react';

import type {
    ActionMeta,
    EditorSelection,
    EntityRef,
    PropertyRange,
    PropertyShapeDraft,
    TemplateDraft,
    TemplateEditorState,
} from '@/components/Templates/TemplateEditor/helpers/types';
import type { Template } from '@/services/backend/types';

export type TemplateUpdatePatch = Partial<
    Pick<TemplateDraft, 'label' | 'description' | 'targetClass' | 'relations' | 'isClosed' | 'hasLabelFormat' | 'formattedLabel'>
>;

export type PropertyUpdatePatch = Partial<Omit<PropertyShapeDraft, 'key' | 'id' | 'range'>>;

export type LinkFrom = { templateId: string; key: string };

export type TemplateEditorAction =
    // hydration — not undoable
    | { type: 'template/hydrate'; template: Template }
    // without `saved`: the template was created but could not be read back; the draft only moves to its stored id and stays dirty
    | { type: 'template/markSaved'; id: string; saved?: Template; previousId?: string }
    // pending classes and predicates created by a save: temporary id → backend id, in every draft and history entry
    | { type: 'entities/resolve'; idMap: Record<string, string> }
    // canvas level — undoable
    | { type: 'template/addExisting'; template: Template; position?: XYPosition; linkFrom?: LinkFrom }
    | { type: 'template/createNew'; draft: TemplateDraft; position?: XYPosition; linkFrom?: LinkFrom }
    | { type: 'template/removeFromCanvas'; id: string }
    // hides a template and everything only reachable through it; their classes stay collapsed until asked for again
    | { type: 'template/collapse'; id: string }
    | { type: 'template/update'; id: string; patch: TemplateUpdatePatch; meta?: ActionMeta }
    // provenance is persisted immediately by ItemMetadata, so it is mirrored without touching history
    | { type: 'template/updateProvenance'; id: string; observatoryId?: string | null; organizationId?: string | null }
    // properties — undoable
    | { type: 'property/add'; templateId: string; key: string; path?: EntityRef | null; range?: PropertyRange; index?: number }
    | { type: 'property/update'; templateId: string; key: string; patch: PropertyUpdatePatch; meta?: ActionMeta }
    | { type: 'property/setRange'; templateId: string; key: string; range: PropertyRange }
    | { type: 'property/remove'; templateId: string; key: string }
    | { type: 'property/reorder'; templateId: string; keys: string[] }
    | { type: 'property/linkToTemplate'; templateId: string; key: string; targetTemplateId: string }
    | { type: 'property/unlink'; templateId: string; key: string }
    // ui — never undoable
    | { type: 'ui/select'; selection: EditorSelection }
    | { type: 'ui/setPositions'; positions: Record<string, XYPosition>; isAutoLayout?: boolean }
    | { type: 'ui/expand'; id: string }
    | { type: 'ui/expandAll'; value: boolean }
    | { type: 'ui/setInspectorOpen'; value: boolean }
    | { type: 'ui/setSaving'; ids: string[] }
    | { type: 'ui/setSaveError'; id: string; message: string | null }
    // history
    | { type: 'history/undo' }
    | { type: 'history/redo' }
    /** Replaces the whole state (Reset: back to the drafts the page seeds, parked drafts thrown away). */
    | { type: 'editor/reset'; state: TemplateEditorState };

/**
 * How the lock, the save guard and the history treat an action: `edit` changes one draft and `canvas` the set of
 * drafts (both undoable), `rewrite` replaces drafts wholesale, `passive` is everything else (loading, a save's outcome, the ui).
 */
export type ActionEffect = 'edit' | 'canvas' | 'rewrite' | 'passive';

export const ACTION_EFFECTS: Record<TemplateEditorAction['type'], ActionEffect> = {
    'template/hydrate': 'passive',
    'template/markSaved': 'passive',
    'entities/resolve': 'passive',
    'template/addExisting': 'canvas',
    'template/createNew': 'canvas',
    'template/removeFromCanvas': 'canvas',
    'template/collapse': 'canvas',
    'template/update': 'edit',
    'template/updateProvenance': 'passive',
    'property/add': 'edit',
    'property/update': 'edit',
    'property/setRange': 'edit',
    'property/remove': 'edit',
    'property/reorder': 'edit',
    'property/linkToTemplate': 'edit',
    'property/unlink': 'edit',
    'ui/select': 'passive',
    'ui/setPositions': 'passive',
    'ui/expand': 'passive',
    'ui/expandAll': 'passive',
    'ui/setInspectorOpen': 'passive',
    'ui/setSaving': 'passive',
    'ui/setSaveError': 'passive',
    'history/undo': 'rewrite',
    'history/redo': 'rewrite',
    'editor/reset': 'rewrite',
};
