import { faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip, Tooltip } from '@heroui/react';
import { FC } from 'react';

import { SYSTEM_TEMPLATE_MESSAGE } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';

/** "System template" beside the name of a locked template, explaining the lock on hover. */
const SystemTemplateBadge: FC = () => (
    <Tooltip delay={0}>
        <Tooltip.Trigger className="inline-flex shrink-0">
            <Chip size="sm" variant="soft" className="gap-1">
                <FontAwesomeIcon icon={faLock} /> System template
            </Chip>
        </Tooltip.Trigger>
        <Tooltip.Content>{SYSTEM_TEMPLATE_MESSAGE}</Tooltip.Content>
    </Tooltip>
);

export default SystemTemplateBadge;
