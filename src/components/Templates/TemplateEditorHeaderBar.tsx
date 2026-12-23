import { faLock, faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button } from '@heroui/react';
import { motion } from 'framer-motion';

import RequireAuthentication from '@/components/RequireAuthentication/RequireAuthentication';
import { templateEditorHref } from '@/components/Templates/helpers/templateTabs';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import SystemTemplateBadge from '@/components/Templates/TemplateEditor/SystemTemplateBadge/SystemTemplateBadge';
import Container from '@/components/Ui/Structure/Container';
import useParams from '@/components/useParams/useParams';

/** The sticky bar of the template page once its title bar scrolls out of view. */
const TemplateEditorHeaderBar = () => {
    const { draft, isLocked: isRootLocked } = useTemplateDraft();
    const { id } = useParams();

    return (
        <motion.div
            className="overflow-hidden"
            initial={{ maxHeight: 0 }}
            animate={{ maxHeight: 60 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            layout
        >
            <div className="fixed top-[72px] right-0 left-0 z-[1000] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.13)] bg-default border-b border-border">
                <Container className="flex items-center gap-2 py-2 min-h-12">
                    <div className="flex min-w-0 grow items-center gap-3">
                        <div className="text-base sm:text-[1.1rem] truncate text-secondary-darker">{`Template: ${draft?.label ?? ''}`}</div>
                        {isRootLocked && <SystemTemplateBadge />}
                    </div>
                    <RequireAuthentication
                        component={Button}
                        className="button--orkg-secondary shrink-0 !h-8"
                        size="sm"
                        isDisabled={isRootLocked}
                        href={templateEditorHref(id)}
                    >
                        <FontAwesomeIcon icon={isRootLocked ? faLock : faPen} /> Edit template
                    </RequireAuthentication>
                </Container>
            </div>
        </motion.div>
    );
};

export default TemplateEditorHeaderBar;
