import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopAppBar } from "./TopAppBar";

export function WorkspaceLayout() {
  return (
    <div className="flex h-screen w-full bg-background text-on-surface overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col ml-64 h-full relative">
        <TopAppBar />
        <main className="flex-1 mt-16 overflow-hidden flex flex-col">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
