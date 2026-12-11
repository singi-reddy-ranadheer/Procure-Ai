import { NavLink } from "react-router-dom";
import {
  FileText,
  Network,
  Settings,
  History,
  ShieldCheck,
  Activity
} from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * Only working modules are listed. Investigation is reached from the tender
 * matrix cells so the active tender context is never lost.
 */
const NAV_ITEMS = [
  { label: "Tenders", icon: FileText, path: "/tenders" },
  { label: "Entity Forensics", icon: Network, path: "/forensics" },
  { label: "Processing Center", icon: Settings, path: "/processing" },
  { label: "Corrigendum & Audit", icon: History, path: "/audit" },
  { label: "Network Inspector", icon: Activity, path: "/network" },
];

export function Sidebar() {
  return (
    <nav className="bg-surface-container fixed left-0 top-0 h-full w-64 border-r border-border-subtle flex flex-col py-4 z-50">
      <div className="px-6 mb-8 flex items-center gap-3">
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-sm">
          <ShieldCheck className="w-5 h-5 text-on-primary" />
        </div>
        <div>
          <h1 className="font-page-title text-page-title font-black text-on-surface tracking-tight">ProcureAI</h1>
          <p className="font-metadata text-metadata text-on-surface-variant">Government Portal</p>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto px-3 space-y-1 custom-scrollbar">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg transition-all",
               isActive
                 ? "text-primary font-bold border-l-2 border-primary bg-primary/10 scale-[0.99]"
                 : "text-on-surface-variant hover:bg-surface-container-highest"
            )}
          >
            <item.icon className={cn("w-5 h-5")} />
            <span className="font-data-tabular text-data-tabular">{item.label}</span>
          </NavLink>
        ))}
      </div>

      <div className="px-6 py-4 border-t border-border-subtle">
        <p className="font-metadata text-metadata text-on-surface-variant">
           Government Portal · SIH prototype
        </p>
      </div>
    </nav>
  );
}
