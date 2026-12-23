import { useRef } from 'react';

import useClampedMenuPosition from '@/components/Templates/TemplateEditor/hooks/useClampedMenuPosition';
import { render, screen } from '@/testUtils';

// jsdom has no layout: the menu and its container report the sizes the test gives them
const layout = (element: HTMLElement, { width, height, container }: { width: number; height: number; container: HTMLElement }) => {
    Object.defineProperty(element, 'offsetWidth', { configurable: true, value: width });
    Object.defineProperty(element, 'offsetHeight', { configurable: true, value: height });
    Object.defineProperty(element, 'offsetParent', { configurable: true, value: container });
};

const canvas = (width: number, height: number) => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { configurable: true, value: width });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: height });
    return container;
};

const Menu = ({ x, y, width, height, container }: { x: number; y: number; width: number; height: number; container: HTMLElement }) => {
    const ref = useRef<HTMLDivElement>(null);
    // the sizes must be in place before the layout effect measures
    const setRef = (element: HTMLDivElement | null) => {
        if (element) {
            layout(element, { width, height, container });
        }
        ref.current = element;
    };
    const { left, top, maxHeight } = useClampedMenuPosition(ref, x, y);
    return <div ref={setRef} data-testid="menu" style={{ left, top, maxHeight }} />;
};

describe('useClampedMenuPosition', () => {
    it('opens at the requested point when the menu fits, capped at the height of the canvas', () => {
        render(<Menu x={100} y={50} width={280} height={300} container={canvas(1000, 800)} />);
        expect(screen.getByTestId('menu')).toHaveStyle({ left: '100px', top: '50px', maxHeight: '784px' });
    });

    it('shifts the menu up and left so it stays inside the canvas', () => {
        render(<Menu x={900} y={700} width={280} height={300} container={canvas(1000, 800)} />);
        // 1000 - 280 - 8 = 712, 800 - 300 - 8 = 492
        expect(screen.getByTestId('menu')).toHaveStyle({ left: '712px', top: '492px' });
    });

    it('pins the menu to the top when the canvas is shorter than the menu', () => {
        render(<Menu x={100} y={400} width={280} height={900} container={canvas(1000, 500)} />);
        expect(screen.getByTestId('menu')).toHaveStyle({ left: '100px', top: '8px', maxHeight: '484px' });
    });
});
