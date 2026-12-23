'use client';

import { Checkbox } from '@heroui/react';
import pluralize from 'pluralize';
import { createContext, FC, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';

import type { DescribedResource } from '@/components/Templates/TemplatesFromResource/helpers/types';

export type ExtractSession = {
    source: DescribedResource;
    /** Proposal (draft) id → the resources that proposal describes. */
    resourcesByDraftId: Record<string, DescribedResource[]>;
    /** When set, the save-review checkbox uses this instead of the single-resource label. */
    applyLabel?: string;
    setApplyClasses: (value: boolean) => void;
    /** The checkbox value at call time. */
    readApplyClasses: () => boolean;
};

const ExtractSessionContext = createContext<ExtractSession | null>(null);

export const useExtractSession = () => useContext(ExtractSessionContext);

/** Resources described by the drafts other than the source, counted once. */
export const countOtherDescribedResources = (sourceId: string, resourcesByDraftId: Record<string, DescribedResource[]>): number => {
    const ids = new Set<string>();
    Object.values(resourcesByDraftId).forEach((resources) => {
        resources.forEach((resource) => {
            if (resource.id !== sourceId) {
                ids.add(resource.id);
            }
        });
    });
    return ids.size;
};

/** The save-review checkbox label. The parenthetical is omitted when nothing besides the source is described. */
export const applyClassesLabel = (sourceLabel: string, otherCount: number): string =>
    otherCount > 0
        ? `Apply the templates to ${sourceLabel} (and ${otherCount} other ${pluralize('resource', otherCount)})`
        : `Apply the templates to ${sourceLabel}`;

type ExtractSessionProviderProps = {
    source: DescribedResource;
    resourcesByDraftId: Record<string, DescribedResource[]>;
    applyLabel?: string;
    children: ReactNode;
};

/** Page-local session for `/templates/new?extractFrom=`. Absent on the ordinary template page. */
const ExtractSessionProvider: FC<ExtractSessionProviderProps> = ({ source, resourcesByDraftId, applyLabel, children }) => {
    const applyClassesRef = useRef(true);
    const setApplyClasses = useCallback((value: boolean) => {
        applyClassesRef.current = value;
    }, []);
    const readApplyClasses = useCallback(() => applyClassesRef.current, []);
    const value = useMemo(
        () => ({ source, resourcesByDraftId, applyLabel, setApplyClasses, readApplyClasses }),
        [source, resourcesByDraftId, applyLabel, setApplyClasses, readApplyClasses],
    );
    return <ExtractSessionContext.Provider value={value}>{children}</ExtractSessionContext.Provider>;
};

export default ExtractSessionProvider;

/**
 * The apply checkbox inside the save-review dialog. The dialog is rendered in its own root, so the
 * checked state lives here and is reported back through `onChange` (the session ref updates at once).
 */
export const ApplyClassesCheckbox: FC<{ label: string; defaultSelected: boolean; onChange: (selected: boolean) => void }> = ({
    label,
    defaultSelected,
    onChange,
}) => {
    const [isSelected, setIsSelected] = useState(defaultSelected);
    return (
        <Checkbox
            isSelected={isSelected}
            onChange={(selected) => {
                setIsSelected(selected);
                onChange(selected);
            }}
            className="mt-3"
        >
            <Checkbox.Content>
                <Checkbox.Control>
                    <Checkbox.Indicator />
                </Checkbox.Control>
                {label}
            </Checkbox.Content>
        </Checkbox>
    );
};
