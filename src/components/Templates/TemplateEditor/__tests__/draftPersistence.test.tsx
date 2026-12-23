import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import { draftStorageKey, readDrafts, writeDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import { toTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import RestoredDraftBanner from '@/components/Templates/TemplateEditor/RestoredDraftBanner/RestoredDraftBanner';

const SCOPE = 'test-scope';

/** Shows the label of the root draft and lets the test rename it. */
const Probe = () => {
    const { draft } = useTemplateDraft();
    const { dispatch, rootId } = useTemplateEditor();
    return (
        <>
            <output data-testid="label">{draft?.label ?? ''}</output>
            <button type="button" onClick={() => dispatch({ type: 'template/update', id: rootId, patch: { label: 'Renamed' } })}>
                rename
            </button>
            <RestoredDraftBanner />
        </>
    );
};

const renderProbe = () =>
    renderWithEditor(<Probe />, { rootId: rootTemplate.id, initialTemplates: [rootTemplate], graphResolution: 'manual', draftScope: SCOPE });

/** Parks a draft of the root template carrying `label`. */
const park = (label: string) =>
    writeDrafts(SCOPE, {
        rootId: rootTemplate.id,
        templates: { [rootTemplate.id]: { ...toTemplateDraft(rootTemplate), label } },
        baselines: {},
        ui: { positions: {}, expandedIds: [rootTemplate.id], collapsedClassIds: [] },
    });

describe('draft persistence', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('parks the drafts once they differ from what the editor opened with', async () => {
        const user = userEvent.setup();
        renderProbe();

        // untouched: nothing is parked, so revisiting does not greet the user with a banner
        await waitFor(() => expect(window.localStorage.getItem(draftStorageKey(SCOPE))).toBeNull());

        await user.click(screen.getByRole('button', { name: 'rename' }));
        await waitFor(() => expect(readDrafts(SCOPE)?.templates[rootTemplate.id].label).toBe('Renamed'));
    });

    it('still parks an edit when the editor is left before the write was due', () => {
        const { unmount } = renderProbe();

        // no waiting: the write is debounced and has not happened yet
        fireEvent.click(screen.getByRole('button', { name: 'rename' }));
        expect(window.localStorage.getItem(draftStorageKey(SCOPE))).toBeNull();

        unmount();
        expect(readDrafts(SCOPE)?.templates[rootTemplate.id].label).toBe('Renamed');
    });

    it('parks nothing when an untouched editor is left', () => {
        const { unmount } = renderProbe();
        unmount();
        expect(window.localStorage.getItem(draftStorageKey(SCOPE))).toBeNull();
    });

    it('restores the parked drafts instead of the stored template, and says so', async () => {
        park('Parked label');
        renderProbe();

        expect(await screen.findByTestId('label')).toHaveTextContent('Parked label');
        expect(screen.getByText('Unsaved draft restored')).toBeInTheDocument();
    });

    it('Reset drops the parked drafts and starts over from the stored template', async () => {
        const user = userEvent.setup();
        park('Parked label');
        renderProbe();

        await user.click(await screen.findByRole('button', { name: /^Reset$/ }));
        await user.click(await screen.findByRole('button', { name: 'Reset' }));

        await waitFor(() => expect(window.localStorage.getItem(draftStorageKey(SCOPE))).toBeNull());
        await waitFor(() => expect(screen.getByTestId('label')).toHaveTextContent(rootTemplate.label));
        expect(screen.queryByText('Unsaved draft restored')).not.toBeInTheDocument();
    });
});
