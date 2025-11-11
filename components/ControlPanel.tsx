import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { Filter, ColumnDetails, CalculatedColumn, CalculatedMetric, DataSet } from '../types';
import FilterPanel from './FilterPanel';
import Button from './Button';
import { CloseIcon, ChevronDownIcon } from './Icons';
import CalculatedColumnPanel from './CalculatedColumnPanel';

interface ControlPanelProps {
  filters: Filter[];
  setFilters: React.Dispatch<React.SetStateAction<Filter[]>>;
  handleGenerate: () => void;
  isLoading: boolean;
  availableColumns: string[];
  columnDetails: Record<string, ColumnDetails>;
  isControlPanelOpen: boolean;
  onClose: () => void;
  toggleControlPanel: () => void;
  calculatedColumns: CalculatedColumn[];
  calculatedMetrics: CalculatedMetric[];
  onAddItem: (type: 'column' | 'metric') => void;
  onEditItem: (type: 'column' | 'metric', item: CalculatedColumn | CalculatedMetric) => void;
  onDeleteCalculatedColumn: (id: number) => void;
  onDeleteCalculatedMetric: (id: number) => void;
  activeDataset: DataSet;
  isMobile: boolean;
  width: number;
  setWidth: (width: number) => void;
  query: string;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  filters,
  setFilters,
  handleGenerate,
  isLoading,
  availableColumns,
  columnDetails,
  isControlPanelOpen,
  onClose,
  toggleControlPanel,
  calculatedColumns,
  calculatedMetrics,
  onAddItem,
  onEditItem,
  onDeleteCalculatedColumn,
  onDeleteCalculatedMetric,
  activeDataset,
  isMobile,
  width,
  setWidth,
  query,
}) => {
  const [isCustomDataExpanded, setIsCustomDataExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'columns' | 'metrics'>('columns');
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const handlePointerMove = useCallback((e: PointerEvent) => {
    if (!resizeRef.current) return;
    const { startX, startWidth } = resizeRef.current;
    const deltaX = e.clientX - startX;
    const newWidth = startWidth + deltaX;
    const minWidth = 320;
    const maxWidth = 800;
    setWidth(Math.max(minWidth, Math.min(newWidth, maxWidth)));
  }, [setWidth]);

  const handlePointerUp = useCallback(() => {
    resizeRef.current = null;
    document.body.style.cursor = 'default';
    document.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('pointerup', handlePointerUp);
  }, [handlePointerMove]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    resizeRef.current = {
        startX: e.clientX,
        startWidth: width,
    };
    document.body.style.cursor = 'col-resize';
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  }, [width, handlePointerMove, handlePointerUp]);

  useEffect(() => {
    return () => {
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
    };
  }, [handlePointerMove, handlePointerUp]);


  return (
    <>
      {/* Backdrop for mobile */}
      <div
        className={`fixed inset-0 bg-black/50 z-30 transition-opacity md:hidden ${isControlPanelOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <aside
        style={!isMobile && isControlPanelOpen ? { width: `${width}px` } : undefined}
        className={`
          bg-light-panel dark:bg-background-light flex flex-col h-full
          transition-all duration-300 ease-in-out
          fixed top-0 left-0 w-full max-w-sm z-40 p-4 
          md:relative md:max-w-none md:z-auto md:p-4 md:border-r md:border-light-border md:dark:border-border
          md:flex-shrink-0
          ${isControlPanelOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0 md:p-0 md:border-r-0'}`}
      >
        {!isMobile && isControlPanelOpen && (
            <div
                onPointerDown={handlePointerDown}
                className="absolute top-0 right-0 -mr-1 h-full w-2 cursor-col-resize group z-10"
                aria-hidden="true"
                role="separator"
            >
                <div className="w-0.5 h-full bg-transparent group-hover:bg-secondary transition-colors duration-200 ml-1"></div>
            </div>
        )}
        <div className="flex items-center justify-between md:hidden mb-4">
          <h2 className="text-xl font-bold">Filters & Columns</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-light-border dark:hover:bg-border">
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        <div className={`flex-grow overflow-y-auto pr-2 -mr-2 min-w-[calc(100%-1rem)] ${!isControlPanelOpen && 'hidden md:block'}`}>
          <FilterPanel
            filters={filters}
            setFilters={setFilters}
            columnDetails={columnDetails}
            activeDataset={activeDataset}
            query={query}
            toggleControlPanel={toggleControlPanel}
            isControlPanelOpen={isControlPanelOpen}
          />
          <div className="mt-6 pt-6 border-t border-light-border dark:border-border">
             <button
              onClick={() => setIsCustomDataExpanded(p => !p)}
              className="flex items-center justify-between w-full text-left"
              aria-expanded={isCustomDataExpanded}
              aria-controls="custom-data-panel"
            >
              <h2 className="text-lg font-semibold text-light-text-primary dark:text-text-primary">
                Build Custom Data
              </h2>
              <ChevronDownIcon
                className={`w-5 h-5 text-light-text-secondary dark:text-text-secondary transition-transform duration-200 ${
                  isCustomDataExpanded ? 'transform rotate-180' : ''
                }`}
              />
            </button>
            
            {isCustomDataExpanded && (
                <div id="custom-data-panel" className="mt-4">
                    <div className="flex mb-3 border-b border-light-border dark:border-border">
                      <button
                        onClick={() => setActiveTab('columns')}
                        className={`flex-1 py-2 text-sm font-medium ${activeTab === 'columns' ? 'border-b-2 border-primary text-light-text-primary dark:text-text-primary' : 'text-light-text-secondary dark:text-text-secondary'}`}
                      >
                        Calculated Columns
                      </button>
                      <button
                        onClick={() => setActiveTab('metrics')}
                        className={`flex-1 py-2 text-sm font-medium ${activeTab === 'metrics' ? 'border-b-2 border-primary text-light-text-primary dark:text-text-primary' : 'text-light-text-secondary dark:text-text-secondary'}`}
                      >
                        Calculated Metrics
                      </button>
                    </div>

                    {activeTab === 'columns' ? (
                      <CalculatedColumnPanel
                        type="column"
                        items={calculatedColumns}
                        onAdd={() => onAddItem('column')}
                        onEdit={(item) => onEditItem('column', item as CalculatedColumn)}
                        onDelete={onDeleteCalculatedColumn}
                      />
                    ) : (
                      <CalculatedColumnPanel
                        type="metric"
                        items={calculatedMetrics}
                        onAdd={() => onAddItem('metric')}
                        onEdit={(item) => onEditItem('metric', item as CalculatedMetric)}
                        onDelete={onDeleteCalculatedMetric}
                      />
                    )}
                </div>
            )}
          </div>
        </div>
        <div className={`mt-auto pt-4 border-t border-light-border dark:border-border min-w-[calc(100%-1rem)] ${!isControlPanelOpen && 'hidden md:block'}`}>
          <Button onClick={handleGenerate} disabled={isLoading} fullWidth>
            {isLoading ? 'Generating...' : 'Generate'}
          </Button>
        </div>
      </aside>
    </>
  );
};

export default React.memo(ControlPanel);