import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { OverviewPage } from './features/overview/OverviewPage';
import { ExplorerPage } from './features/explorer/ExplorerPage';
import { EnvironmentPage } from './features/environment/EnvironmentPage';
import { MethodologyPage } from './features/methodology/MethodologyPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { IntroPage } from './features/intro/IntroPage';
import { NotBuiltPage } from './features/placeholder/NotBuiltPage';

export function App() {
  return (
    <Routes>
      <Route path="intro" element={<IntroPage />} />
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="explorer" element={<ExplorerPage />} />
        <Route path="environment" element={<EnvironmentPage />} />
        <Route
          path="compare"
          element={<NotBuiltPage title="Comparative Analytics" detail="Comparison rules are implemented and tested in the domain layer. The comparison view is not built yet." />}
        />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="methodology" element={<MethodologyPage />} />
        <Route path="*" element={<NotBuiltPage title="Page not found" detail="This page does not exist." />} />
      </Route>
    </Routes>
  );
}
