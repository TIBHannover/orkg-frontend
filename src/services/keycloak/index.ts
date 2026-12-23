import { env } from '@orkg/runtime-env';
import { jwtDecode, JwtPayload } from 'jwt-decode';
import { signOut } from 'next-auth/react';

import { clearAllDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';

export const ROLES = {
    ROLE_ADMIN: 'admin',
    ROLE_CURATOR: 'curator',
};

export const federatedLogout = async ({ redirectUri }: { redirectUri: string }) => {
    // the parked template drafts are this user's unsaved work: the next user of this browser must not inherit them
    clearAllDrafts();
    try {
        const response = await fetch(`${env('NEXT_PUBLIC_URL')}/auth/federated-logout?redirect_uri=${redirectUri}`);
        const data = await response.json();
        if (response.ok) {
            await signOut({ redirect: false });
            window.location.href = data.url;
            return;
        }
        throw new Error(data.error);
    } catch (error) {
        await signOut({ redirect: false });
        window.location.href = '/';
    }
};

type RealmAccess = { roles: string[] };

type KeycloakTokenPayload = JwtPayload & { realm_access?: RealmAccess };

export const decodeToken = (token: string) => jwtDecode<KeycloakTokenPayload>(token);

export const hasRealmRole = (role: string, access?: RealmAccess) => {
    return !!access && access.roles?.indexOf?.(role) >= 0;
};

export const visitAccountUrl = (referrerUrl: string) => {
    const url = `${env('NEXT_PUBLIC_KEYCLOAK_URL')}/realms/${env('NEXT_PUBLIC_KEYCLOAK_REALM')}/account?referrer=${env(
        'NEXT_PUBLIC_KEYCLOAK_CLIENT_ID',
    )}&referrer_uri=${referrerUrl}`;
    window.location.href = url;
};
