'use client';

import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip, Spinner } from '@heroui/react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { FC } from 'react';

import useCountInstances from '@/components/Class/hooks/useCountInstances';
import ClassInstances from '@/components/ClassInstances/ClassInstances';
import LoadingOverlay from '@/components/LoadingOverlay/LoadingOverlay';
import Tabs from '@/components/Tabs/Tabs';
import { DIAGRAM_TAB, INSTANCES_TAB, OVERVIEW_TAB, resolveTemplateTab } from '@/components/Templates/helpers/templateTabs';
import Overview from '@/components/Templates/Tabs/Overview/Overview';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import GraphResolver from '@/components/Templates/TemplateEditor/TemplateEditorProvider/GraphResolver';
import Container from '@/components/Ui/Structure/Container';
import useParams from '@/components/useParams/useParams';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

// the diagram bundle (React Flow, dagre, html-to-image) loads only when the Diagram tab is opened
const TemplateWorkspace = dynamic(() => import('@/components/Templates/TemplateEditor/TemplateWorkspace/TemplateWorkspace'), {
    ssr: false,
    loading: () => (
        <div className="flex h-full items-center justify-center gap-3 text-muted">
            <Spinner size="lg" />
            Loading the diagram…
        </div>
    ),
});

type TabsContainerProps = {
    id: string;
};

const TabsContainer: FC<TabsContainerProps> = ({ id }) => {
    const { activeTab } = useParams();
    const searchParams = useSearchParams();
    const { draft } = useTemplateDraft();
    const { isLoadingRoot } = useTemplateEditorStatus();
    const router = useRouter();

    const targetClassId = draft?.targetClass?.id;
    // a class created on Save has no instances yet
    const instancesClassId = targetClassId && !isTemporaryId(targetClassId) ? targetClassId : undefined;
    const { countInstances, isLoading: isLoadingCount } = useCountInstances(instancesClassId);

    const requestedTab = resolveTemplateTab(activeTab);
    // until the template is loaded it is unknown whether the Instances tab exists
    let activeKey = OVERVIEW_TAB;
    if (requestedTab === INSTANCES_TAB && (instancesClassId || isLoadingRoot)) {
        activeKey = INSTANCES_TAB;
    } else if (requestedTab === DIAGRAM_TAB) {
        activeKey = DIAGRAM_TAB;
    }

    const onTabChange = (key: string) => {
        // keeps every query param
        const query = searchParams.toString();
        router.push(`${reverse(ROUTES.TEMPLATE_TABS, { id, activeTab: key })}${query ? `?${query}` : ''}`);
    };

    return (
        <Container className="mt-4 relative">
            <LoadingOverlay isLoading={isLoadingRoot} className="rounded" loadingText={<h1 className="text-2xl">Loading</h1>} />
            <Tabs
                className="box rounded"
                destroyOnHidden={false}
                onChange={onTabChange}
                activeKey={activeKey}
                items={[
                    {
                        label: 'Overview',
                        key: OVERVIEW_TAB,
                        children: (
                            <div className="px-6 py-4">
                                <Overview />
                            </div>
                        ),
                    },
                    {
                        label: 'Diagram',
                        key: DIAGRAM_TAB,
                        // mounted only while shown: the canvas measures its container to fit the view,
                        // its bundle loads on demand and the nested templates resolve while it is open
                        children: activeKey === DIAGRAM_TAB && !isLoadingRoot && (
                            <div className="h-[calc(100dvh-220px)] min-h-[520px] overflow-hidden rounded-b">
                                <GraphResolver />
                                <TemplateWorkspace isEmbedded />
                            </div>
                        ),
                    },
                    ...(instancesClassId
                        ? [
                              {
                                  label: (
                                      <span className="inline-flex items-center gap-2">
                                          Instances
                                          {isLoadingCount ? (
                                              <FontAwesomeIcon icon={faSpinner} spin />
                                          ) : (
                                              <Chip size="sm" variant="soft">
                                                  {countInstances}
                                              </Chip>
                                          )}
                                      </span>
                                  ),
                                  key: INSTANCES_TAB,
                                  children: (
                                      <div className="px-6 py-4">
                                          <ClassInstances classId={instancesClassId} title="template" />
                                      </div>
                                  ),
                              },
                          ]
                        : []),
                ]}
            />
        </Container>
    );
};

export default TabsContainer;
