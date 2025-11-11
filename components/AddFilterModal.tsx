
import React, { useState, useMemo, useEffect } from 'react';
import { CloseIcon, PlusIcon } from './Icons';

interface AddFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableColumns: string[];
  onAdd: (selectedColumns: string[]) => void;
}

const AddFilterModal: React.FC<AddFilterModalProps> = ({ isOpen, onClose, availableColumns, onAdd }) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  const filteredColumns = useMemo(() => 
    availableColumns.filter(col => col.toLowerCase().includes(searchTerm.toLowerCase())),
    [availableColumns, searchTerm]
  );

  const toggleSelection = (column: string) => {
    setSelected(prev => {
      const newSet = new Set(prev);
      if (newSet.has(column)) {
        newSet.delete(column);
      } else {
        newSet.add(column);
      }
      return newSet;
    });
  };

  const handleAddClick = () => {
    onAdd(Array.from(selected));
    onClose();
  };
  
  // Reset state when modal is closed
  useEffect(() => {
    if (!isOpen) {
        setSelected(new Set());
        setSearchTerm('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-300"
      aria-labelledby="modal-title" role="dialog" aria-modal="true"
    >
      <div className="fixed inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-light-panel dark:bg-background-light rounded-lg shadow-xl w-full max-w-md m-4 flex flex-col max-h-[80vh]">
        <header className="flex items-center justify-between p-4 border-b border-light-border dark:border-border flex-shrink-0">
          <h2 id="modal-title" className="text-xl font-bold">Add Filters by Field</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-light-border dark:hover:bg-border transition-colors">
            <CloseIcon className="w-5 h-5" />
          </button>
        </header>

        <main className="p-4 flex-grow overflow-hidden flex flex-col">
          <input
            type="text"
            placeholder="Search columns..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none mb-4 flex-shrink-0"
            autoFocus
          />
          <div className="flex-grow border border-light-border dark:border-border rounded-lg overflow-y-auto p-2">
            {filteredColumns.map(col => (
              <label key={col} className="flex items-center gap-3 p-2 hover:bg-light-background dark:hover:bg-background-dark rounded-md cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(col)}
                  onChange={() => toggleSelection(col)}
                  className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary"
                />
                <span className="text-sm">{col}</span>
              </label>
            ))}
            {filteredColumns.length === 0 && (
                <p className="text-sm text-center text-light-text-secondary dark:text-text-secondary py-4">No columns found.</p>
            )}
          </div>
        </main>

        <footer className="flex justify-end gap-3 p-4 bg-light-background dark:bg-background-dark border-t border-light-border dark:border-border rounded-b-lg flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">Cancel</button>
          <button onClick={handleAddClick} disabled={selected.size === 0} className="px-4 py-2 text-sm font-medium rounded-md bg-secondary text-white hover:bg-secondary-light disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
            <PlusIcon className="w-4 h-4" />
            Add {selected.size > 0 ? selected.size : ''} Filter{selected.size !== 1 ? 's' : ''}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default React.memo(AddFilterModal);
