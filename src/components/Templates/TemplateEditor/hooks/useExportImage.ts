import { toast } from '@heroui/react';
import { getNodesBounds, getViewportForBounds, useReactFlow } from '@xyflow/react';
import { useCallback, useState } from 'react';

import { downloadFromHref } from '@/utilsTyped';

/** Renders the whole canvas to a PNG. Must be used inside a ReactFlowProvider. */
const useExportImage = (fileName: string) => {
    const { getNodes } = useReactFlow();
    const [isConvertingToImage, setIsConvertingToImage] = useState(false);

    const exportImage = useCallback(async () => {
        const viewportElement = document.querySelector('.react-flow__viewport') as HTMLElement | null;
        if (!viewportElement) {
            return;
        }
        setIsConvertingToImage(true);
        try {
            // compute a transform that shows every node, then override the viewport transform for the render
            const nodesBounds = getNodesBounds(getNodes());
            const imageWidth = Math.max(nodesBounds.width, 320) || 1024;
            const imageHeight = Math.max(nodesBounds.height, 240) || 768;
            const viewport = getViewportForBounds(nodesBounds, imageWidth, imageHeight, 0.5, 2, 0);
            // html-to-image is ~520KB: it is loaded when someone exports, not with the editor
            const { toPng } = await import('html-to-image');
            const dataUrl = await toPng(viewportElement, {
                backgroundColor: 'transparent',
                width: imageWidth,
                height: imageHeight,
                // cross-origin stylesheets (e.g. Next.js fonts) throw when html-to-image inlines fonts
                skipFonts: true,
                style: {
                    width: imageWidth.toString(),
                    height: imageHeight.toString(),
                    transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
                },
            });
            downloadFromHref(dataUrl, fileName);
        } catch (error) {
            console.error(error);
            toast.danger('Could not export the diagram as an image');
        } finally {
            setIsConvertingToImage(false);
        }
    }, [getNodes, fileName]);

    return { exportImage, isConvertingToImage };
};

export default useExportImage;
