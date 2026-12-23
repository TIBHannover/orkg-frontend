'use client';

import { useRouter } from 'next/navigation';
import { FC, ReactNode, useCallback, useRef } from 'react';
import { useSWRConfig } from 'swr';

import applyExtractedClasses from '@/app/templates/new/applyExtractedClasses';
import { templateEditorHref } from '@/components/Templates/helpers/templateTabs';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import AfterSaveProvider from '@/components/Templates/TemplateEditor/hooks/afterSave';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import type { SaveResult } from '@/components/Templates/TemplateEditor/hooks/useSaveTemplates';
import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import TemplateWorkspace from '@/components/Templates/TemplateEditor/TemplateWorkspace/TemplateWorkspace';
import ExtractSessionProvider, { useExtractSession } from '@/components/Templates/TemplatesFromResource/ExtractSession/ExtractSessionContext';
import type { ExtractionSession } from '@/components/Templates/TemplatesFromResource/hooks/useTemplateProposals';
import { isStaleAfterSave } from '@/components/Templates/TemplatesFromResource/staleUrls';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type SaveBridgeProps = {
    children: ReactNode;
};

/**
 * After a confirmed save that stored something: optionally classify the resources the stored drafts describe
 * and drop the stale caches. Once every draft is stored, keep editing the saved template on its own page.
 */
const SaveBridge: FC<SaveBridgeProps> = ({ children }) => {
    const session = useExtractSession();
    const store = useEditorStore();
    const router = useRouter();
    const { mutate } = useSWRConfig();
    // draft id → stored id over every save of this page: a draft that failed the first time is stored by a later save
    const storedIds = useRef<Record<string, string>>({});

    const onSaved = useCallback(
        async (result: SaveResult) => {
            Object.assign(storedIds.current, result.idMap);
            if (session?.readApplyClasses()) {
                await applyExtractedClasses({
                    resourcesByDraftId: session.resourcesByDraftId,
                    saved: { idMap: storedIds.current, savedIds: result.savedIds },
                    templates: store.getSnapshot().state.templates,
                });
            }
            // not awaited: the redirect does not wait for refetches. Explicit undefined drops the entries of closed pages too.
            mutate(isStaleAfterSave, undefined, { revalidate: true });
            // drafts that could not be stored are still on the canvas, and only this page holds them
            if (!result.ok) {
                return;
            }
            // `template/markSaved` already moved the root onto its stored id (which a restored draft would not have matched)
            const savedRootId = store.getSnapshot().state.rootId;
            if (savedRootId && !isTemporaryId(savedRootId)) {
                // replace: the browser's Back must not return to the unsaved draft
                router.replace(templateEditorHref(savedRootId));
            }
        },
        [mutate, router, session, store],
    );

    return <AfterSaveProvider onSaved={onSaved}>{children}</AfterSaveProvider>;
};

type NewTemplateEditorProps = {
    drafts: TemplateDraft[];
    session?: ExtractionSession;
    /**
     * Parks the draft in the browser under this key. An extraction session is never given one: its
     * proposals are numbered by position, so once the resource changes a restored draft could carry the id of another proposal.
     */
    draftScope?: string;
};

/** The canvas, full page, seeded with drafts that exist only in memory until Save. */
const NewTemplateEditor: FC<NewTemplateEditorProps> = ({ drafts, session, draftScope }) => {
    const rootId = drafts[0]?.id;
    if (!rootId) {
        return null;
    }
    const workspace = (
        <SaveBridge>
            <TemplateWorkspace backHref={reverse(ROUTES.TEMPLATES)} backLabel="Back to templates" />
        </SaveBridge>
    );
    return (
        <TemplateEditorProvider key={rootId} rootId={rootId} initialDrafts={drafts} draftScope={draftScope}>
            {session ? (
                <ExtractSessionProvider source={session.source} resourcesByDraftId={session.resourcesByDraftId} applyLabel={session.applyLabel}>
                    {workspace}
                </ExtractSessionProvider>
            ) : (
                workspace
            )}
        </TemplateEditorProvider>
    );
};

export default NewTemplateEditor;
