import React, { useState, useRef, useEffect } from 'react';
import type { ViewMode, DataSet } from '../types';
import { TableIcon, PivotIcon, ChartIcon, MenuIcon, ChevronLeftIcon, ChevronRightIcon, FilterIcon, ChevronDownIcon, SettingsIcon, DownloadIcon } from './Icons';

interface NavbarProps {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  activeDataset: DataSet;
  setActiveDataset: (dataset: DataSet) => void;
  onMenuClick: () => void;
  isControlPanelOpen: boolean;
  toggleControlPanel: () => void;
  isConfigPanelOpen: boolean;
  toggleConfigPanel: () => void;
  isMobile: boolean;
  isPortrait: boolean;
  onDownloadPrd: () => void;
}

const Navbar: React.FC<NavbarProps> = ({
  viewMode,
  setViewMode,
  activeDataset,
  setActiveDataset,
  onMenuClick,
  isControlPanelOpen,
  toggleControlPanel,
  isConfigPanelOpen,
  toggleConfigPanel,
  isMobile,
  isPortrait,
  onDownloadPrd
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const viewModeTabs: { mode: ViewMode; label: string; icon: React.ReactElement }[] = [
    { mode: 'chart', label: 'Chart', icon: <ChartIcon className="w-5 h-5" /> },
    { mode: 'pivot', label: 'Pivot', icon: <PivotIcon className="w-5 h-5" /> },
    { mode: 'table', label: 'Table', icon: <TableIcon className="w-5 h-5" /> },
  ];

  const datasetTabs: { id: DataSet, label: string }[] = [
    { id: 'transactions', label: 'Transactions' },
    { id: 'rfq_orders', label: 'RFQ Orders' },
  ];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
            setIsDropdownOpen(false);
        }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedTab = viewModeTabs.find(tab => tab.mode === viewMode);

  const renderViewSwitcher = () => {
    // Desktop tabs
    if (!isMobile) {
      return (
        <div className="flex items-center bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-lg p-1">
          {viewModeTabs.map(tab => (
            <button
              key={tab.mode}
              onClick={() => setViewMode(tab.mode)}
              className={`flex items-center gap-2 px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                viewMode === tab.mode
                  ? 'bg-secondary text-white shadow-sm'
                  : 'text-light-text-secondary dark:text-text-secondary hover:bg-light-border dark:hover:bg-border hover:text-light-text-primary dark:hover:text-text-primary'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      );
    }
    
    // Mobile landscape dropdown
    if (isMobile && !isPortrait) {
       return (
         <div className="relative" ref={dropdownRef}>
           <button
             onClick={() => setIsDropdownOpen(prev => !prev)}
             className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors bg-light-background dark:bg-background-dark border border-light-border dark:border-border text-light-text-primary dark:text-text-primary"
             aria-haspopup="true"
             aria-expanded={isDropdownOpen}
           >
             {selectedTab?.icon}
             <span>{selectedTab?.label}</span>
             <ChevronDownIcon className={`w-4 h-4 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
           </button>
           {isDropdownOpen && (
             <div className="absolute right-0 mt-2 w-40 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md shadow-lg z-20">
               <div className="py-1" role="menu" aria-orientation="vertical">
                 {viewModeTabs.map(tab => (
                   <button
                     key={tab.mode}
                     onClick={() => {
                       setViewMode(tab.mode);
                       setIsDropdownOpen(false);
                     }}
                     className={`w-full text-left flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                       viewMode === tab.mode
                         ? 'bg-secondary text-white'
                         : 'text-light-text-primary dark:text-text-primary hover:bg-light-background dark:hover:bg-background-dark'
                     }`}
                     role="menuitem"
                   >
                     {tab.icon}
                     {tab.label}
                   </button>
                 ))}
               </div>
             </div>
           )}
         </div>
       );
    }

    // Mobile portrait, hide switcher
    return null;
  };

  return (
    <header className="flex-shrink-0 bg-light-panel dark:bg-background-light p-2 sm:p-3 flex justify-between items-center border-b border-light-border dark:border-border">
      <div className="flex items-center gap-2 sm:gap-4">
        <button onClick={onMenuClick} className="p-2 rounded-md hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors">
            <MenuIcon className="w-5 h-5" />
        </button>
        <button
          onClick={toggleControlPanel}
          className="p-2 rounded-md hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors md:hidden"
          title="Show Filters"
        >
          <FilterIcon className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="pulse-gradient" x1="0%" y1="50%" x2="100%" y2="50%">
                        <stop offset="0%" stopColor="#3B82F6" />
                        <stop offset="100%" stopColor="#8B5CF6" />
                    </linearGradient>
                </defs>
                <path
                    d="M2 12.5H6L8 8.5L11 15.5L13 10.5L15 13.5L17 12.5H22"
                    stroke="url(#pulse-gradient)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
            <h1 className="text-xl font-bold text-light-text-primary dark:text-text-primary hidden sm:block">Excalibur</h1>
        </div>
        <nav className="hidden md:flex items-center gap-1 bg-light-background dark:bg-background-dark p-1 rounded-lg border border-light-border dark:border-border">
          {datasetTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveDataset(tab.id)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeDataset === tab.id
                  ? 'bg-light-panel dark:bg-background-light text-light-text-primary dark:text-text-primary shadow-sm'
                  : 'text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {renderViewSwitcher()}
        {(viewMode === 'chart' || viewMode === 'pivot') && (
            <button
                onClick={toggleConfigPanel}
                className="p-2 rounded-md hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors md:hidden"
                title="Toggle Analysis Panel"
                aria-label="Toggle Analysis Panel"
            >
                <SettingsIcon className="w-5 h-5" />
            </button>
        )}
        <button
            onClick={onDownloadPrd}
            className="p-2 rounded-md hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors"
            title="Download Product Requirements Document"
        >
            <DownloadIcon className="w-5 h-5" />
        </button>
        <div className="hidden sm:flex items-center gap-2">
            <div className="w-8 h-8 rounded-full border-2 border-light-border dark:border-border flex items-center justify-center bg-light-background dark:bg-background-dark p-1">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-secondary -rotate-45">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
            </div>
            <div className="hidden lg:block">
                <p className="text-sm font-semibold text-light-text-primary dark:text-text-primary">Jeff D.</p>
                <p className="text-xs text-light-text-secondary dark:text-text-secondary">Business Analyst</p>
            </div>
        </div>
      </div>
    </header>
  );
};

export default React.memo(Navbar);