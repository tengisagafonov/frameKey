import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import AppLayout from "@/routes/app-layout";
import BrandKitPage from "@/routes/brand-kit";
import ExportsPage from "@/routes/exports";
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
import SettingsPage from "@/routes/settings";
import TemplatesPage from "@/routes/templates";
import "@/styles/globals.css";

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/projects" replace /> },
  { path: "/login", element: <LoginPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/new", element: <ProjectsNewPage /> },
      { path: "/projects/:id", element: <ProjectOverviewPage /> },
      { path: "/projects/:id/photos", element: <ProjectPhotosPage /> },
      { path: "/projects/:id/copy", element: <ProjectCopyPage /> },
      { path: "/projects/:id/social", element: <ProjectSocialPage /> },
      { path: "/projects/:id/brochure", element: <ProjectBrochurePage /> },
      { path: "/projects/:id/exports", element: <ProjectExportsPage /> },
      { path: "/templates", element: <TemplatesPage /> },
      { path: "/exports", element: <ExportsPage /> },
      { path: "/brand-kit", element: <BrandKitPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/kitchen-sink", element: <KitchenSinkPage /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
    <Toaster position="bottom-right" />
  </StrictMode>,
);
