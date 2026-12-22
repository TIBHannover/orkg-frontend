import '@testing-library/jest-dom/vitest';

import { useRouter } from 'next-router-mock';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { resetDb } from '@/services/mocks/db';
import seed from '@/services/mocks/seed';
import server from '@/services/mocks/server';

vi.mock('next-client-cookies', () => {
    return {
        useCookies: () => ({
            get: vi.fn().mockReturnValue(null),
            set: vi.fn(),
            remove: vi.fn(),
        }),
    };
});

beforeAll(async () => {
    server.listen();
    vi.setConfig({ testTimeout: 30000 });
    await seed();
});

afterEach(async () => {
    server.resetHandlers();
    resetDb();
    await seed();
});

afterAll(() => {
    server.close();
});

window.scrollTo = vi.fn();

vi.mock('@/components/UserAvatar/UserAvatar', () => ({
    default: () => null,
}));

window.scrollTo = vi.fn();

vi.mock('next-auth/react', () => {
    const originalModule = vi.importActual('next-auth/react');
    const mockSession = {
        expires: new Date(Date.now() + 2 * 86400).toISOString(),
        user: { name: 'test', id: '123', email: 'test@example.com' },
    };
    return {
        __esModule: true,
        ...originalModule,
        useSession: vi.fn(() => {
            return { data: mockSession, status: 'authenticated' };
        }),
        signIn: vi.fn(),
        signOut: vi.fn(),
        log: vi.fn(),
        getSession: vi.fn(),
    };
});

global.ResizeObserver = vi.fn(function (this: any) {
    this.observe = vi.fn();
    this.unobserve = vi.fn();
    this.disconnect = vi.fn();
}) as any;

vi.mock('next/navigation', () => {
    const usePathname = () => {
        const router = useRouter();
        return router.pathname;
    };

    const useSearchParams = () => {
        const router = useRouter();
        return new URLSearchParams(router.query as Record<string, string>);
    };

    return {
        useRouter,
        usePathname,
        useSearchParams,
        useParams: () => ({}),
    };
});

// jsdom has no layout, so offsetParent is always null; ag-grid dereferences it for popups now that jsdom 31 computes `position: static`
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get(this: HTMLElement) {
        return this.parentElement;
    },
});

// required due to the usage of react-use and react-slick https://github.com/akiran/ts/issues/742
window.matchMedia =
    window.matchMedia ||
    (() => ({
        matches: false,
        media: '',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
