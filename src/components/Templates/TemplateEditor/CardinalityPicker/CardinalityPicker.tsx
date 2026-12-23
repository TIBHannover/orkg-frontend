import { Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { FC, Key, useState } from 'react';

export const CARDINALITY_OPTIONS: { id: string; label: string }[] = [
    { id: '0,*', label: 'Zero or more [0,*]' },
    { id: '0,1', label: 'Optional [0,1]' },
    { id: '1,1', label: 'Exactly one [1,1]' },
    { id: '1,*', label: 'One or more [1,*]' },
    { id: 'range', label: 'Custom...' },
];

/** The option matching a cardinality, or undefined when it needs the custom fields. No minimum means 0. */
export const getCardinalityPreset = (minCount: number | null, maxCount: number | null): string | undefined => {
    const id = `${minCount ?? 0},${maxCount ?? '*'}`;
    return CARDINALITY_OPTIONS.some((option) => option.id === id) ? id : undefined;
};

const parseCount = (value: string): number | null => {
    if (value.trim() === '') {
        return null;
    }
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

type CardinalityPickerProps = {
    minCount: number | null;
    maxCount: number | null;
    onChange: (minCount: number | null, maxCount: number | null) => void;
    isDisabled?: boolean;
    /** Id of the select; the custom fields derive theirs from it, so several pickers on one page stay unique. */
    id: string;
    size?: 'sm' | 'md';
    /** Why the counts are refused; marks the inputs invalid and is shown under them. */
    errorMessage?: string;
};

/**
 * Cardinality presets with a custom min/max fallback. The preset is derived from the counts
 * (no local copy that can go stale); "Custom" only persists while the user asked for it.
 */
const CardinalityPicker: FC<CardinalityPickerProps> = ({ minCount, maxCount, onChange, isDisabled = false, id, size = 'md', errorMessage }) => {
    const preset = getCardinalityPreset(minCount, maxCount);
    const [customRequested, setCustomRequested] = useState(preset === undefined);
    const selected = customRequested || !preset ? 'range' : preset;

    const handleSelectionChange = (key: Key | null) => {
        if (!key) {
            return;
        }
        const value = key.toString();
        if (value === 'range') {
            setCustomRequested(true);
            return;
        }
        setCustomRequested(false);
        const [min, max] = value.split(',');
        onChange(Number.parseInt(min, 10), max === '*' ? null : Number.parseInt(max, 10));
    };

    const rowClass = 'flex flex-col gap-1';

    return (
        <div className="flex flex-col gap-3">
            <div className={rowClass}>
                <Label htmlFor={id}>Cardinality</Label>
                <div>
                    <Select
                        aria-label="Cardinality"
                        selectedKey={selected}
                        onSelectionChange={handleSelectionChange}
                        isDisabled={isDisabled}
                        isInvalid={!!errorMessage}
                        className="w-full"
                    >
                        <Select.Trigger id={id} className={`w-full ${size === 'sm' ? '!h-8 text-sm' : ''}`}>
                            <Select.Value />
                            <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                            <ListBox>
                                {CARDINALITY_OPTIONS.map((option) => (
                                    <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                                        {option.label}
                                        <ListBox.ItemIndicator />
                                    </ListBox.Item>
                                ))}
                            </ListBox>
                        </Select.Popover>
                    </Select>
                </div>
            </div>
            {selected === 'range' && (
                <>
                    <div className={rowClass}>
                        <Label htmlFor={`${id}-min-count`}>Minimum occurrence</Label>
                        <div>
                            <TextField
                                fullWidth
                                value={minCount !== null ? String(minCount) : ''}
                                onChange={(value) => onChange(parseCount(value), maxCount)}
                                isDisabled={isDisabled}
                                isInvalid={!!errorMessage}
                                aria-label="Minimum occurrence"
                            >
                                <Input
                                    id={`${id}-min-count`}
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="Minimum number of occurrences"
                                    className="!border !border-border focus:!border-accent"
                                />
                            </TextField>
                        </div>
                    </div>
                    <div className={rowClass}>
                        <Label htmlFor={`${id}-max-count`}>Maximum occurrence</Label>
                        <div>
                            <TextField
                                fullWidth
                                value={maxCount !== null ? String(maxCount) : ''}
                                onChange={(value) => onChange(minCount, parseCount(value))}
                                isDisabled={isDisabled}
                                isInvalid={!!errorMessage}
                                aria-label="Maximum occurrence"
                            >
                                <Input
                                    id={`${id}-max-count`}
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="Maximum number of occurrences"
                                    className="!border !border-border focus:!border-accent"
                                />
                            </TextField>
                            {!isDisabled && <p className="text-muted text-xs mt-1">Leave empty if there is no upper limit (unbounded)</p>}
                        </div>
                    </div>
                </>
            )}
            {errorMessage && <p className="m-0 text-xs text-danger">{errorMessage}</p>}
        </div>
    );
};

export default CardinalityPicker;
