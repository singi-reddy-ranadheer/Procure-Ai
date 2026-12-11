import React from 'react';
import { NavView } from '../../types';
import { LayoutDashboard, FolderGit2, Table2, ShieldCheck, FileBox } from 'lucide-react';

interface BottomNavProps {
  currentView: NavView;
  onNavigate: (view: NavView) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentView, onNavigate }) => {
  const tabs: { id: NavView; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'tender-workspace', label: 'Tender', icon: <FolderGit2 className="w-5 h-5" /> },
    { id: 'compliance-matrix', label: 'Matrix', icon: <Table2 className="w-5 h-5" /> },
    { id: 'capability-passport', label: 'Passport', icon: <ShieldCheck className="w-5 h-5" /> },
    { id: 'evidence-vault', label: 'Vault', icon: <FileBox className="w-5 h-5" /> },
  ];

  return (
    <nav 
      aria-label="Mobile navigation" 
      className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-md border-t border-border-subtle md:hidden pb-safe shadow-lg"
    >
      <div className="flex items-center justify-around h-16 px-1 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const isActive = currentView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-all select-none cursor-pointer ${
                 isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
               <div className={`relative p-1 rounded-lg transition-colors ${isActive ? 'bg-primary/10 text-primary' : ''}`}>
                {tab.icon}
                {isActive && (
                   <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-primary rounded-full ring-2 ring-white" />
                )}
              </div>
               <span className={`text-[10px] sm:text-xs mt-0.5 leading-none tracking-tight ${isActive ? 'font-bold text-primary' : 'font-medium text-on-surface-variant'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
