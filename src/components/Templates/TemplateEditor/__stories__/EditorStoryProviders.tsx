import { SessionProvider } from 'next-auth/react';
import { NuqsAdapter } from 'nuqs/adapters/react';
import { FC, ReactNode } from 'react';

const toBase64Url = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** An unsigned token whose payload the Storybook `jsonwebtoken` stub decodes: "Story User", optionally a curator. */
const fakeSession = (isCurator: boolean) =>
    ({
        user: { name: 'Story User', email: 'story@example.org' },
        access_token: `${toBase64Url({ alg: 'none', typ: 'JWT' })}.${toBase64Url({
            sub: 'story-user',
            realm_access: { roles: isCurator ? ['curator'] : [] },
        })}.`,
        expires: '2999-01-01T00:00:00.000Z',
    }) as unknown as NonNullable<Parameters<typeof SessionProvider>[0]['session']>;

type EditorStoryProvidersProps = {
    isEditMode: boolean;
    /** Curators may edit system templates (those describing a class the ORKG relies on). */
    isCurator?: boolean;
    children: ReactNode;
};

/**
 * Providers the template editor stories need: an authenticated session (edit mode is only kept
 * for signed-in users) and nuqs reading the `?isEditMode=` param this component writes to the URL.
 */
const EditorStoryProviders: FC<EditorStoryProvidersProps> = ({ isEditMode, isCurator = true, children }) => {
    if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('isEditMode', String(isEditMode));
        window.history.replaceState(null, '', url);
    }
    return (
        <SessionProvider session={fakeSession(isCurator)} refetchOnWindowFocus={false}>
            <NuqsAdapter>{children}</NuqsAdapter>
        </SessionProvider>
    );
};

export default EditorStoryProviders;
