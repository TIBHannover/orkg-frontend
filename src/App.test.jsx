import { beforeAll, describe, expect, it, vi } from 'vitest';

import Index from '@/app/page';
import { render, screen } from '@/testUtils';

beforeAll(() => {
    window.scrollTo = vi.fn();
});

const setup = () => {
    render(<Index />);
};

describe('App', () => {
    it('renders without crashing', () => {
        setup();
        expect(screen.getByText(/Browse by research field/i)).toBeInTheDocument();
    });
});
