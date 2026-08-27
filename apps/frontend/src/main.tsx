import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import AppLayout from "@/routes/app-layout";
import BillingPage from "@/routes/billing";
import BillingSuccessPage from "@/routes/billing-success";
import BrandKitPage from "@/routes/brand-kit";
import ExportsPage from "@/routes/exports";
import FlowProPage from "@/routes/flow-pro";
import HomePage from "@/routes/home";
import KitchenSinkPage from "@/routes/kitchen-sink";
import LoginPage from "@/routes/login";
import ProjectBrochurePage from "@/routes/project-brochure";
import ProjectCopyPage from "@/routes/project-copy";
import ProjectExportsPage from "@/routes/project-exports";
import ProjectOverviewPage from "@/routes/project-overview";
import ProjectPhotosPage from "@/routes/project-photos";
import ProjectSocialPage from "@/routes/project-social";
import ProjectsPage from "@/routes/projects";
import ProjectsNewPage from "@/routes/projects-new";
import RegisterPage from "@/routes/register";
import SettingsPage from "@/routes/settings";
import TemplatesPage from "@/routes/templates";
import "@/styles/globals.css";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/projects" replace />;
  return children;
}

const router = createBrowserRouter([
  { path: "/", element: <HomePage /> },
  {
    path: "/login",
    element: (
      <GuestOnly>
        <LoginPage />
      </GuestOnly>
    ),
  },
  {
    path: "/register",
    element: (
      <GuestOnly>
        <RegisterPage />
      </GuestOnly>
    ),
  },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/new", element: <ProjectsNewPage /> },
      { path: "/projects/:id", element: <ProjectOverviewPage /> },
      { path: "/projects/:id/photos", element: <ProjectPhotosPage /> },
      { path: "/projects/:id/copy", element: <ProjectCopyPage /> },
      { path: "/projects/:id/social", element: <ProjectSocialPage /> },
      { path: "/projects/:id/brochure", element: <ProjectBrochurePage /> },
      { path: "/projects/:id/exports", element: <ProjectExportsPage /> },
      { path: "/flow", element: <FlowProPage /> },
      { path: "/flow/pro", element: <Navigate to="/flow" replace /> },
      { path: "/templates", element: <TemplatesPage /> },
      { path: "/exports", element: <ExportsPage /> },
      { path: "/brand-kit", element: <BrandKitPage /> },
      { path: "/billing", element: <BillingPage /> },
      { path: "/billing/success", element: <BillingSuccessPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/kitchen-sink", element: <KitchenSinkPage /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </AuthProvider>
  </StrictMode>,
);
