import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ToastProvider, TooltipProvider } from '@/components/ui';
import { ROUTES } from '@/lib/constants';
import { AppLayout } from '@/components/layout';
import { LandingPage } from '@/pages/LandingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MotionStudioPage } from '@/pages/MotionStudioPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ExportsPage } from '@/pages/ExportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { HelpPage } from '@/pages/HelpPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AssistantDrawer } from '@/features/assistant';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={200}>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path={ROUTES.landing} element={<LandingPage />} />

              <Route element={<AppLayout />}>
                <Route path={ROUTES.dashboard} element={<DashboardPage />} />
                <Route path={ROUTES.studio} element={<MotionStudioPage />} />
                <Route path={ROUTES.projects} element={<ProjectsPage />} />
                <Route path={ROUTES.exports} element={<ExportsPage />} />
                <Route path={ROUTES.settings} element={<SettingsPage />} />
                <Route path={ROUTES.help} element={<HelpPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <AssistantDrawer />
          </BrowserRouter>
        </ToastProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}

export default App;
