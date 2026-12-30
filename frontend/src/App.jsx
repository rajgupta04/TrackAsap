import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { useFeatureStore } from './store/featureStore';
import { initTelemetry, trackPageView } from './utils/telemetry';
import { flushSpeechQueue } from './utils/speechUtils';
import Layout from './components/layout/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import DailyTracker from './pages/DailyTracker';
import Analytics from './pages/Analytics';
import PhysiqueTracker from './pages/PhysiqueTracker';
import Profile from './pages/Profile';
import Sheets from './pages/Sheets';
import Problems from './pages/Problems';
import Playground from './pages/Playground';
import Discussion from './pages/Discussion';
import Admin from './pages/Admin';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Leaderboard from './pages/Leaderboard';
import LandingPage from './pages/LandingPage';
import EmailVerified from './pages/EmailVerified';
import ResetPassword from './pages/ResetPassword';
import Roadmap from './pages/Roadmap';
import ProblemArena from './pages/ProblemArena';
import ProblemSetterStudio from './pages/ProblemSetterStudio';
import ProblemSolve from './pages/ProblemSolve';
import Interview from './pages/Interview';
import InterviewRoom from './pages/InterviewRoom';
import InterviewResults from './pages/InterviewResults';
import ThemeModal from './components/layout/ThemeModal';

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-neon-green"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Feature Route guard (redirects if section is toggled off and user is not admin)
const FeatureRoute = ({ feature, children }) => {
  const { showProblems, showLeaderboard } = useFeatureStore();
  const { user } = useAuthStore();

  const isEnabled =
    user?.role === 'admin' ||
    (feature === 'problems' && showProblems) ||
    (feature === 'leaderboard' && showLeaderboard);

  if (!isEnabled) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Public Route wrapper (redirects to dashboard if authenticated)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-neon-green"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    const searchParams = new URLSearchParams(location.search);
    const redirect = searchParams.get('redirect') || location.state?.from || '/dashboard';
    return <Navigate to={redirect} replace />;
  }

  return children;
};

function App() {
  const { currentTheme } = useThemeStore();
  const { fetchFeatures } = useFeatureStore();
  const { checkAuth, token, isAuthenticated } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    initTelemetry();
  }, []);

  useEffect(() => {
    if (location.pathname) {
      trackPageView(location.pathname);
      // Guarantee any live speech synthesis immediately halts when navigating to any other page
      if (!location.pathname.startsWith('/interview/room')) {
        return flushSpeechQueue();
      }
    }
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
  }, [currentTheme]);

  useEffect(() => {
    fetchFeatures();
    if (token) {
      checkAuth();
    }
  }, []);

  return (
    <>
      <ThemeModal />
      <Routes>
        {/* Fully public — no auth required */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/verify-email/:token" element={<EmailVerified />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        {/* Public Landing Page & Auth Routes */}
        <Route
          path="/"
          element={
            <PublicRoute>
              <LandingPage />
            </PublicRoute>
          }
        />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        {/* Main App Layout */}
        <Route element={<Layout />}>
          {/* Guest or Member Accessible Routes */}
          <Route path="/arena" element={<ProblemArena />} />
          <Route path="/roadmap" element={<Roadmap />} />
          <Route path="/sheets" element={<Sheets />} />
          <Route
            path="/leaderboard"
            element={
              <FeatureRoute feature="leaderboard">
                <Leaderboard />
              </FeatureRoute>
            }
          />

          {/* Authenticated Member Only Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/daily-tracker"
            element={
              <ProtectedRoute>
                <DailyTracker />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/physique"
            element={
              <ProtectedRoute>
                <PhysiqueTracker />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/problems"
            element={
              <ProtectedRoute>
                <FeatureRoute feature="problems">
                  <Problems />
                </FeatureRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/playground"
            element={
              <ProtectedRoute>
                <Playground />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hub"
            element={
              <ProtectedRoute>
                <Discussion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/discussion"
            element={
              <ProtectedRoute>
                <Discussion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/discussions"
            element={
              <ProtectedRoute>
                <Discussion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/interview"
            element={
              <ProtectedRoute>
                <Interview />
              </ProtectedRoute>
            }
          />
          <Route
            path="/interview/results/:sessionId"
            element={
              <ProtectedRoute>
                <InterviewResults />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio"
            element={
              <ProtectedRoute>
                <ProblemSetterStudio />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Admin />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Standalone Full-screen Problem Solving Workspace */}
        <Route path="/solve/:slug" element={<ProblemSolve />} />

        {/* Standalone Immersive AI Live Voice Interview Room */}
        <Route
          path="/interview/room/:sessionId"
          element={
            <ProtectedRoute>
              <InterviewRoom />
            </ProtectedRoute>
          }
        />

        {/* Catch all */}
        <Route
          path="*"
          element={<Navigate to={isAuthenticated ? '/dashboard' : '/'} replace />}
        />
      </Routes>
    </>
  );
}

export default App;
