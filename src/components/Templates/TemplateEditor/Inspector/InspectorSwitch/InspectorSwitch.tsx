import { Switch } from '@heroui/react';
import { FC } from 'react';

type InspectorSwitchProps = {
    label: string;
    description: string;
    isSelected: boolean;
    onChange: (isSelected: boolean) => void;
    isDisabled?: boolean;
};

/** An on/off setting of the inspector forms: its name, and underneath what switching it on means. */
const InspectorSwitch: FC<InspectorSwitchProps> = ({ label, description, isSelected, onChange, isDisabled }) => (
    <Switch isSelected={isSelected} onChange={onChange} isDisabled={isDisabled} className="items-start">
        <Switch.Content>
            <Switch.Control>
                <Switch.Thumb />
            </Switch.Control>
            <span className="flex flex-col text-sm">
                <span className="font-medium">{label}</span>
                <span className="text-xs font-normal text-muted">{description}</span>
            </span>
        </Switch.Content>
    </Switch>
);

export default InspectorSwitch;
