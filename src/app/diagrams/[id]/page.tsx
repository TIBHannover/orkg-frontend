import LazyDiagramEditor from '@/components/DiagramEditor/LazyDiagramEditor/LazyDiagramEditor';

export default async function DiagramPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <LazyDiagramEditor id={id} />;
}
