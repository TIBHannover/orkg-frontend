import type { Metadata } from 'next';

import LazyDiagramEditor from '@/components/DiagramEditor/LazyDiagramEditor/LazyDiagramEditor';

export const metadata: Metadata = {
    title: 'Create diagram - ORKG',
};

export default function CreateDiagramPage() {
    return <LazyDiagramEditor />;
}
