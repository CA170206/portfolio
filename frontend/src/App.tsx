import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { PortfolioRoute } from './components/PortfolioRoute';
import { Toast } from './components/ui/Toast';

import { Hero } from './sections/Hero';
import { About } from './sections/About';
import { Projects } from './sections/Projects';
import { Experience } from './sections/Experience';
import { Skills } from './sections/Skills';
import { Certificates } from './sections/Certificates';
import { Education } from './sections/Education';
import { GitHubSection } from './sections/GitHubSection';
import { LinkedInSection } from './sections/LinkedInSection';
import { Contact } from './sections/Contact';

import type { Project, CertificateItem } from './types/portfolio';

import { AuthProvider } from './admin/context/AuthContext';
import { PortfolioDataProvider } from './context/PortfolioDataContext';
import { ProtectedRoute } from './admin/components/ProtectedRoute';

const CaseStudyModal = lazy(() =>
  import('./components/CaseStudyModal').then((m) => ({ default: m.CaseStudyModal }))
);
const CertPreviewModal = lazy(() =>
  import('./components/CertPreviewModal').then((m) => ({ default: m.CertPreviewModal }))
);

const LoginPage = lazy(() =>
  import('./admin/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminLayout = lazy(() =>
  import('./admin/components/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const DashboardOverview = lazy(() =>
  import('./admin/pages/DashboardOverview').then((m) => ({ default: m.DashboardOverview }))
);
const ProfileEditor = lazy(() =>
  import('./admin/pages/ProfileEditor').then((m) => ({ default: m.ProfileEditor }))
);
const ProjectsManager = lazy(() =>
  import('./admin/pages/ProjectsManager').then((m) => ({ default: m.ProjectsManager }))
);
const CertificatesManager = lazy(() =>
  import('./admin/pages/CertificatesManager').then((m) => ({ default: m.CertificatesManager }))
);
const ExperienceManager = lazy(() =>
  import('./admin/pages/ExperienceManager').then((m) => ({ default: m.ExperienceManager }))
);
const EducationManager = lazy(() =>
  import('./admin/pages/EducationManager').then((m) => ({ default: m.EducationManager }))
);
const SkillsManager = lazy(() =>
  import('./admin/pages/SkillsManager').then((m) => ({ default: m.SkillsManager }))
);
const SocialLinksManager = lazy(() =>
  import('./admin/pages/SocialLinksManager').then((m) => ({ default: m.SocialLinksManager }))
);

/**
 * Public portfolio view containing all public sections.
 * Preserved identically from the existing portfolio.
 */
export function PublicPortfolio() {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(
    null
  );
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'info';
  } | null>(null);

  const showToast = (
    message: string,
    type: 'success' | 'info' = 'success'
  ) => {
    setToast({ message, type });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f8fafc] text-slate-900 transition-colors duration-200 selection:bg-[#d6a83a]/25 selection:text-[#946914] dark:bg-[#12161b] dark:text-[#f4f5f6] dark:selection:text-[#e2b94f]">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.03] dark:opacity-[0.02]"
        style={{
          backgroundImage:
            'linear-gradient(#8b949e 1px, transparent 1px), linear-gradient(90deg, #8b949e 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <Navbar />

      <PortfolioRoute />

      <main className="relative z-10">
        <Hero />

        <About />

        <Projects
          onSelectProject={(project) => setSelectedProject(project)}
        />

        <Experience />

        <Skills />

        <Certificates
          onSelectCertificate={(certificate) =>
            setSelectedCert(certificate)
          }
        />

        <Education />

        <GitHubSection />

        <LinkedInSection />

        <Contact onShowToast={showToast} />
      </main>

      <Footer />

      <Suspense fallback={null}>
        {selectedProject && (
          <CaseStudyModal
            project={selectedProject}
            onClose={() => setSelectedProject(null)}
          />
        )}

        {selectedCert && (
          <CertPreviewModal
            certificate={selectedCert}
            onClose={() => setSelectedCert(null)}
          />
        )}
      </Suspense>

      <Toast
        message={toast ? toast.message : null}
        type={toast ? toast.type : 'success'}
        onClose={() => setToast(null)}
      />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Portfolio Route */}
            <Route
              path="/"
              element={
                <PortfolioDataProvider>
                  <PublicPortfolio />
                </PortfolioDataProvider>
              }
            />

            {/* Admin Authentication */}
            <Route
              path="/admin/login"
              element={
                <Suspense fallback={<div className="min-h-screen bg-[#12161b]" />}>
                  <LoginPage />
                </Suspense>
              }
            />

            {/* Protected Admin Dashboard Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <Suspense fallback={<div className="min-h-screen bg-[#12161b]" />}>
                    <AdminLayout />
                  </Suspense>
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardOverview />} />
              <Route path="profile" element={<ProfileEditor />} />
              <Route path="projects" element={<ProjectsManager />} />
              <Route path="certificates" element={<CertificatesManager />} />
              <Route path="experience" element={<ExperienceManager />} />
              <Route path="education" element={<EducationManager />} />
              <Route path="skills" element={<SkillsManager />} />
              <Route path="social-links" element={<SocialLinksManager />} />
            </Route>

            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;