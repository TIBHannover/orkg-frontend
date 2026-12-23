import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import { createPendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import useTemplateGraph from '@/components/Templates/TemplateEditor/hooks/useTemplateGraph';
import { templatesUrl } from '@/services/backend/templates';
import { templateR0TemplateR40006 } from '@/services/mocks/backend/__mocks__/Templates';
import server from '@/services/mocks/server';
import { fireEvent, screen, waitFor } from '@/testUtils';

const GraphProbe = () => {
    const { templates, rootId, dispatch } = useTemplateEditor();
    const { unresolvedClassIds, pendingClassIds, isResolving } = useTemplateGraph();
    const { rootError } = useTemplateEditorStatus();
    return (
        <div>
            <div data-testid="error">{String((rootError as Error | undefined)?.message ?? '')}</div>
            <div data-testid="root">{rootId}</div>
            <div data-testid="loaded">{Object.keys(templates).sort().join(',')}</div>
            <div data-testid="unresolved">{unresolvedClassIds.sort().join(',')}</div>
            <div data-testid="pending">{pendingClassIds.join(',')}</div>
            <div data-testid="resolving">{String(isResolving)}</div>
            <button type="button" onClick={() => dispatch({ type: 'template/collapse', id: 'R44415' })}>
                collapse R44415
            </button>
        </div>
    );
};

describe('useTemplateGraph', () => {
    it('loads the root template and resolves the templates behind its class ranges', async () => {
        renderWithEditor(<GraphProbe />, { rootId: 'R40006' });

        // root R40006 has class ranges C5001 (→ R44415), DCLocation (no template) and C2005 (→ R35087)
        await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('R35087,R40006,R44415'));
        await waitFor(() => expect(screen.getByTestId('unresolved')).toHaveTextContent('DCLocation'));
        // classes without a template stay pending (their empty page is cached, so they are not requested again), nothing else is
        expect(screen.getByTestId('pending')).toHaveTextContent('DCLocation');
        expect(screen.getByTestId('error')).toBeEmptyDOMElement();
    });

    it('does not resolve a class again once the user collapsed its template', async () => {
        renderWithEditor(<GraphProbe />, { rootId: 'R40006' });
        await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('R35087,R40006,R44415'));

        fireEvent.click(screen.getByText('collapse R44415'));
        await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('R35087,R40006'));
        // C5001 (the class of R44415) is no longer looked up although the root still points at it
        expect(screen.getByTestId('pending')).not.toHaveTextContent('C5001');
        await waitFor(() => expect(screen.getByTestId('resolving')).toHaveTextContent('false'));
        expect(screen.getByTestId('loaded')).toHaveTextContent('R35087,R40006');
    });

    it('never looks up the template of a class that is only created on Save', async () => {
        const requestedClasses: (string | null)[] = [];
        server.use(
            http.get(templatesUrl, ({ request }) => {
                requestedClasses.push(new URL(request.url).searchParams.get('target_class'));
                return HttpResponse.json({ content: [], page: { total_pages: 0, total_elements: 0, size: 1, number: 0 } });
            }),
        );
        const pendingClass = createPendingRef('class', { label: 'New class' });
        const PendingRangeProbe = () => {
            const { templates, dispatch } = useTemplateEditor();
            const { pendingClassIds } = useTemplateGraph();
            const key = templates.R1?.properties[1]?.key;
            return (
                <div>
                    <div data-testid="pending">{pendingClassIds.join(',')}</div>
                    <button
                        type="button"
                        onClick={() =>
                            key && dispatch({ type: 'property/setRange', templateId: 'R1', key, range: { kind: 'class', class: pendingClass } })
                        }
                    >
                        use new class
                    </button>
                </div>
            );
        };
        renderWithEditor(<PendingRangeProbe />, { rootId: 'R1', initialTemplates: [rootTemplate] });
        await waitFor(() => expect(screen.getByTestId('pending')).toHaveTextContent('C2'));

        fireEvent.click(screen.getByText('use new class'));
        await waitFor(() => expect(screen.getByTestId('pending')).toBeEmptyDOMElement());
        expect(requestedClasses.some((classId) => classId?.startsWith('tmp-'))).toBe(false);
    });

    it('terminates on cyclic references', async () => {
        // R44415 (class C5001) gets a property pointing back at C4000, the class of R40006
        server.use(
            http.get(templatesUrl, ({ request }) => {
                const targetClass = new URL(request.url).searchParams.get('target_class');
                if (targetClass === 'C5001') {
                    return HttpResponse.json({
                        content: [
                            {
                                ...templateR0TemplateR40006,
                                id: 'R44415',
                                label: 'Cycle',
                                target_class: { id: 'C5001', label: 'C5001' },
                                properties: [{ ...templateR0TemplateR40006.properties[0], class: { id: 'C4000', label: 'R40006' } }],
                            },
                        ],
                        page: { total_pages: 1, total_elements: 1, size: 1, number: 0 },
                    });
                }
                return HttpResponse.json({ content: [], page: { total_pages: 0, total_elements: 0, size: 1, number: 0 } });
            }),
        );
        renderWithEditor(<GraphProbe />, { rootId: 'R40006' });

        await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('R40006,R44415'));
        await waitFor(() => expect(screen.getByTestId('resolving')).toHaveTextContent('false'));
        // C4000 (the root's class) is never requested again: the cycle stops at the loaded template
        expect(screen.getByTestId('pending')).not.toHaveTextContent('C4000');
        expect(screen.getByTestId('unresolved')).toHaveTextContent('C2005,DCLocation');
    });
});
