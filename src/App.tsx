import React, { Suspense, useCallback, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { Navbar } from './components/Navbar';
import { PublicHome } from './components/PublicHome';
import { ToastContainer } from './components/ToastContainer';
import {
  getCabinetUrl,
  getPublicPath,
  PUBLIC_PATHS,
  PublicPage,
  resolvePublicRoute,
  ROLE_TO_SLUG,
  SLUG_TO_ROLE,
} from './utils/routes';

// Code Splitting via React.lazy() for optimal initial bundle & load speed
const PublicTimetable = React.lazy(() =>
  import('./components/PublicTimetable').then((m) => ({ default: m.PublicTimetable }))
);
const LoginView = React.lazy(() =>
  import('./components/LoginView').then((m) => ({ default: m.LoginView }))
);
const StudentCabinet = React.lazy(() =>
  import('./components/cabinets/StudentCabinet').then((m) => ({ default: m.StudentCabinet }))
);
const TeacherCabinet = React.lazy(() =>
  import('./components/cabinets/TeacherCabinet').then((m) => ({ default: m.TeacherCabinet }))
);
const ParentCabinet = React.lazy(() =>
  import('./components/cabinets/ParentCabinet').then((m) => ({ default: m.ParentCabinet }))
);
const AdminCabinet = React.lazy(() =>
  import('./components/cabinets/AdminCabinet').then((m) => ({ default: m.AdminCabinet }))
);

const CabinetLoadingFallback: React.FC = () => {
  const { t } = useSchool();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-3">
      <div className="w-9 h-9 border-3 border-blue-200 dark:border-blue-900 border-t-[#2563EB] rounded-full animate-spin" />
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono tracking-wider">
        {t('loadingText')}
      </span>
    </div>
  );
};

interface PublicRouteViewProps {
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

const PublicRouteView: React.FC<PublicRouteViewProps> = ({
  onNavigatePage,
  onOpenPortal,
}) => {
  const location = useLocation();
  const { page, sectionId } = resolvePublicRoute(location.pathname);

  useEffect(() => {
    if (page === 'home' && sectionId && sectionId !== 'hero') {
      const timer = setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname, page, sectionId]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      <Navbar
        activePage={page}
        activeSectionId={sectionId}
        onNavigatePage={onNavigatePage}
        onOpenPortal={onOpenPortal}
      />
      <main className="flex-1">
        {page === 'home' ? (
          <PublicHome
            onNavigatePage={onNavigatePage}
            onOpenPortal={onOpenPortal}
          />
        ) : (
          <Suspense fallback={<CabinetLoadingFallback />}>
            <PublicTimetable
              onBackHome={() => onNavigatePage('home', 'hero')}
            />
          </Suspense>
        )}
      </main>
    </div>
  );
};

interface LoginRouteViewProps {
  onBackHome: () => void;
}

const LoginRouteView: React.FC<LoginRouteViewProps> = ({ onBackHome }) => {
  const { currentUser } = useSchool();
  const location = useLocation();

  if (currentUser) {
    const state = location.state as { from?: string } | null;
    const expectedPrefix = `/kabinet/${ROLE_TO_SLUG[currentUser.role]}/`;
    const targetUrl =
      state?.from && state.from.startsWith(expectedPrefix)
        ? state.from
        : getCabinetUrl(currentUser.role);
    return <Navigate to={targetUrl} replace />;
  }

  return (
    <Suspense fallback={<CabinetLoadingFallback />}>
      <LoginView onBackHome={onBackHome} />
    </Suspense>
  );
};

interface CabinetRouteViewProps {
  onBackHome: () => void;
}

const CabinetRouteView: React.FC<CabinetRouteViewProps> = ({ onBackHome }) => {
  const { currentUser } = useSchool();
  const location = useLocation();
  const { roleSlug, tab } = useParams<{ roleSlug?: string; tab?: string }>();

  if (!currentUser) {
    return (
      <Navigate
        to={PUBLIC_PATHS.login}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  const resolvedRole = roleSlug ? SLUG_TO_ROLE[roleSlug.toLowerCase()] : undefined;
  const expectedSlug = ROLE_TO_SLUG[currentUser.role];

  if (!resolvedRole || resolvedRole !== currentUser.role || roleSlug !== expectedSlug || !tab) {
    const nextTab = resolvedRole === currentUser.role ? tab : undefined;
    return <Navigate to={getCabinetUrl(currentUser.role, nextTab)} replace />;
  }

  return (
    <Suspense fallback={<CabinetLoadingFallback />}>
      {currentUser.role === 'admin' && <AdminCabinet onBackHome={onBackHome} />}
      {currentUser.role === 'teacher' && <TeacherCabinet onBackHome={onBackHome} />}
      {currentUser.role === 'student' && <StudentCabinet onBackHome={onBackHome} />}
      {currentUser.role === 'parent' && <ParentCabinet onBackHome={onBackHome} />}
    </Suspense>
  );
};

const AppRouter: React.FC = () => {
  const { currentUser } = useSchool();
  const navigate = useNavigate();
  const location = useLocation();

  // Clear legacy sessionStorage keys if present
  useEffect(() => {
    try {
      sessionStorage.removeItem('thfl147_view');
      sessionStorage.removeItem('thfl147_public_page');
    } catch {
      // ignore
    }
  }, []);

  const handleNavigatePublic = useCallback(
    (page: PublicPage, sectionId?: string) => {
      const targetPath = getPublicPath(page, sectionId);
      if (location.pathname === targetPath) {
        if (page === 'home' && sectionId && sectionId !== 'hero') {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      navigate(targetPath);
    },
    [location.pathname, navigate]
  );

  const handleOpenPortal = useCallback(() => {
    if (currentUser) {
      navigate(getCabinetUrl(currentUser.role));
    } else {
      navigate(PUBLIC_PATHS.login);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentUser, navigate]);

  const publicPaths = [
    PUBLIC_PATHS.home,
    PUBLIC_PATHS.news,
    '/duyurular',
    '/elanlar',
    '/news',
    PUBLIC_PATHS.honors,
    '/nailiyyetler',
    '/honors',
    PUBLIC_PATHS.about,
    '/hakkimizda',
    '/about',
    PUBLIC_PATHS.contact,
    '/iletisim',
    '/contact',
    PUBLIC_PATHS.timetable,
    '/cedvel',
    '/timetable',
  ];

  return (
    <Routes>
      {publicPaths.map((path) => (
        <Route
          key={path}
          path={path}
          element={
            <PublicRouteView
              onNavigatePage={handleNavigatePublic}
              onOpenPortal={handleOpenPortal}
            />
          }
        />
      ))}
      <Route
        path={PUBLIC_PATHS.login}
        element={<LoginRouteView onBackHome={() => handleNavigatePublic('home', 'hero')} />}
      />
      <Route
        path="/login"
        element={<LoginRouteView onBackHome={() => handleNavigatePublic('home', 'hero')} />}
      />
      <Route
        path="/kabinet"
        element={<CabinetRouteView onBackHome={() => handleNavigatePublic('home', 'hero')} />}
      />
      <Route
        path="/kabinet/:roleSlug"
        element={<CabinetRouteView onBackHome={() => handleNavigatePublic('home', 'hero')} />}
      />
      <Route
        path="/kabinet/:roleSlug/:tab"
        element={<CabinetRouteView onBackHome={() => handleNavigatePublic('home', 'hero')} />}
      />
      <Route path="*" element={<Navigate to={PUBLIC_PATHS.home} replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <SchoolProvider>
        <AppRouter />
        <ToastContainer />
      </SchoolProvider>
    </BrowserRouter>
  );
}
