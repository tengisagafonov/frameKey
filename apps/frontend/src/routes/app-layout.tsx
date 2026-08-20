import { Outlet } from "react-router";
import { AppSidebar } from "@/components/framekey/app-sidebar";
import { useJobReconciler } from "@/lib/store/hooks";

export default function AppLayout() {
  // Settles any run that finished while the user was elsewhere, so returning
  // to the app shows a completed campaign rather than a frozen progress bar.
  useJobReconciler();

  return (
    <div className="flex min-h-svh flex-1">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
