
import React from 'react';
import type { Filter, SavedQuery, ColumnDetails, DataSet } from '../types';
import FilterPanel from './FilterPanel';
import SavedQueries from './SavedQueries';
import Button from './Button';

interface SidebarProps {
  filters: Filter[];
  setFilters: React.Dispatch<React.SetStateAction<Filter[]>>;
  handleGenerate: () => void;
  isLoading: boolean;
  savedQueries: SavedQuery[];
  saveQuery: (name: string) => void;
  loadQuery: (query: SavedQuery) => void;
  deleteQuery: (id: number) => void;
  updateQueryName: (id: number, name: string) => void;
  columnDetails: Record<string, ColumnDetails>;
  activeDataset: DataSet;
  query: string;
  // FIX: Add missing props required by FilterPanel.
  toggleControlPanel: () => void;
  isControlPanelOpen: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({
  filters,
  setFilters,
  handleGenerate,
  isLoading,
  savedQueries,
  saveQuery,
  loadQuery,
  deleteQuery,
  updateQueryName,
  columnDetails,
  activeDataset,
  query,
  // FIX: Destructure added props.
  toggleControlPanel,
  isControlPanelOpen,
}) => {
  return (
    <aside className="w-80 bg-gray-900 p-4 flex flex-col h-full border-r border-gray-700/50">
      <h1 className="text-2xl font-bold text-white mb-6">KDB+ Explorer</h1>
      
      <div className="flex-grow overflow-y-auto pr-2 -mr-2">
        {/* FIX: Pass missing `toggleControlPanel` and `isControlPanelOpen` props required by FilterPanelProps. */}
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
          columnDetails={columnDetails}
          activeDataset={activeDataset}
          query={query}
          toggleControlPanel={toggleControlPanel}
          isControlPanelOpen={isControlPanelOpen}
        />
        <SavedQueries
          queries={savedQueries}
          saveQuery={saveQuery}
          loadQuery={loadQuery}
          deleteQuery={deleteQuery}
          updateQueryName={updateQueryName}
        />
      </div>

      <div className="mt-auto pt-4">
        <Button onClick={handleGenerate} disabled={isLoading} fullWidth>
          {isLoading ? 'Generating...' : 'Generate'}
        </Button>
      </div>
    </aside>
  );
};

export default Sidebar;
