import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { emptyPage, rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import { createEmptyTemplateDraft } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import AfterSaveProvider from '@/components/Templates/TemplateEditor/hooks/afterSave';
import useEditorActions from '@/components/Templates/TemplateEditor/hooks/useEditorActions';
import type { SaveResult } from '@/components/Templates/TemplateEditor/hooks/useSaveTemplates';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import { templatesUrl } from '@/services/backend/templates';
import { templateR44415 } from '@/services/mocks/backend/__mocks__/Templates';
import server from '@/services/mocks/server';
import { fireEvent, screen, waitFor } from '@/testUtils';

// the review is a dialog of its own (see the save review); here every save is confirmed
vi.mock('@/components/Templates/TemplateEditor/hooks/useSaveReview', () => ({ default: () => async () => true }));

const onSaved = vi.fn<(result: SaveResult) => void>();

const Probe = () => {
    const { dispatch } = useTemplateEditor();
    const { save } = useEditorActions();
    return (
        <>
            <button type="button" onClick={() => dispatch({ type: 'template/update', id: 'R1', patch: { label: 'Renamed' } })}>
                rename stored
            </button>
            <button
                type="button"
                onClick={() => {
                    const draft = createEmptyTemplateDraft({ label: 'Nested', targetClass: { id: 'C9', label: 'C9' } });
                    dispatch({ type: 'template/createNew', draft });
                    dispatch({ type: 'property/add', templateId: draft.id, key: 'k', path: { id: 'P1', label: 'p' } });
                }}
            >
                add new
            </button>
            <button type="button" onClick={() => save()}>
                save
            </button>
        </>
    );
};

const renderProbe = () =>
    renderWithEditor(
        <AfterSaveProvider onSaved={onSaved}>
            <Probe />
        </AfterSaveProvider>,
        { rootId: 'R1', initialTemplates: [rootTemplate] },
    );

describe('useEditorActions', () => {
    beforeEach(() => {
        onSaved.mockClear();
        server.use(
            http.get(templatesUrl, () => HttpResponse.json(emptyPage)),
            http.post(templatesUrl, () => new HttpResponse(null, { status: 201, headers: { Location: `${templatesUrl}/R44415` } })),
            http.get(`${templatesUrl}/:id`, () => HttpResponse.json(templateR44415)),
        );
    });

    it('tells the page about the drafts a save stored, also when another draft of that save failed', async () => {
        server.use(http.put(`${templatesUrl}/:id`, () => new HttpResponse(null, { status: 500 })));
        renderProbe();

        fireEvent.click(screen.getByRole('button', { name: 'rename stored' }));
        fireEvent.click(screen.getByRole('button', { name: 'add new' }));
        fireEvent.click(screen.getByRole('button', { name: 'save' }));

        await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
        const [[result]] = onSaved.mock.calls;
        expect(result.ok).toBe(false);
        expect(result.savedIds).toEqual(['R44415']);
        expect(result.failedIds).toEqual(['R1']);
    });

    it('stays silent when a save stored nothing', async () => {
        server.use(http.put(`${templatesUrl}/:id`, () => new HttpResponse(null, { status: 500 })));
        renderProbe();

        fireEvent.click(screen.getByRole('button', { name: 'rename stored' }));
        fireEvent.click(screen.getByRole('button', { name: 'save' }));

        await screen.findByText(/Could not save/);
        expect(onSaved).not.toHaveBeenCalled();
    });
});
