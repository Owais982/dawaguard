import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import './index.css';
import { AppProvider, useApp } from './lib/app-state.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import { Spinner } from './components/ui.jsx';

const lazyNamed = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const Scan = lazy(() => import('./pages/Scan.jsx'));
const Prices = lazy(() => import('./pages/Prices.jsx'));
const Ask = lazy(() => import('./pages/Ask.jsx'));
const Pharmacies = lazy(() => import('./pages/Pharmacies.jsx'));
const MedicinePage = lazyNamed(() => import('./pages/Medicine.jsx'), 'MedicinePage');
const ReferencePage = lazyNamed(() => import('./pages/Medicine.jsx'), 'ReferencePage');
const AlertsPage = lazyNamed(() => import('./pages/Library.jsx'), 'AlertsPage');
const GuidesPage = lazyNamed(() => import('./pages/Library.jsx'), 'GuidesPage');
const GuidePage = lazyNamed(() => import('./pages/Library.jsx'), 'GuidePage');
const AccountPage = lazyNamed(() => import('./pages/Account.jsx'), 'AccountPage');
const ProfilePage = lazyNamed(() => import('./pages/Account.jsx'), 'ProfilePage');

function NotFound() { const { t } = useApp(); return <div className="card"><p>{t('noResults')}</p><Link className="btn mt-4" to="/">{t('back')}</Link></div>; }
function Loading() { const { t } = useApp(); return <Spinner label={t('loading')} />; }

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="scan" element={<Scan />} />
              <Route path="prices" element={<Prices />} />
              <Route path="ask" element={<Ask />} />
              <Route path="pharmacies" element={<Pharmacies />} />
              <Route path="medicine/:reg" element={<MedicinePage />} />
              <Route path="reference/:id" element={<ReferencePage />} />
              <Route path="alerts" element={<AlertsPage />} />
              <Route path="guides" element={<GuidesPage />} />
              <Route path="guides/:id" element={<GuidePage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  </StrictMode>,
);
