import React from 'react';
import type { ViewMode } from '../types';
import { TableIcon, PivotIcon, ChartIcon } from './Icons';

interface HeaderProps {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  query: string | undefined;
}

const Header: React.FC<HeaderProps> = ({ viewMode, setViewMode, query }) => {
  const tabs: { mode: ViewMode; label: string; icon: React.ReactElement }[] = [
    { mode: 'table', label: 'Table', icon: <TableIcon className="w-5 h-5" /> },
    { mode: 'pivot', label: 'Pivot', icon: <PivotIcon className="w-5 h-5" /> },
    { mode: 'chart', label: 'Chart', icon: <ChartIcon className="w-5 h-5" /> },
  ];

  return (
    <header className="flex-shrink-0 bg-gray-900 p-4 flex justify-between items-center border-b border-gray-700/50">
      <div className="flex-1">
        {query && (
          <div className="bg-gray-800 rounded-md p-2 max-w-2xl">
            <code className="text-sm text-cyan-300">{query}</code>
          </div>
        )}
      </div>
      <div className="flex items-center bg-gray-800 rounded-lg p-1">
        {tabs.map(tab => (
          <button
            key={tab.mode}
            onClick={() => setViewMode(tab.mode)}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              viewMode === tab.mode
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:bg-gray-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
};

export default Header;