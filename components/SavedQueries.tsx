
import React, { useState, useRef, useEffect } from 'react';
import type { SavedQuery } from '../types';
import { SaveIcon, LoadIcon, TrashIcon, EditIcon, CheckIcon, CloseIcon } from './Icons';

interface SavedQueriesProps {
  queries: SavedQuery[];
  saveQuery: (name: string) => void;
  loadQuery: (query: SavedQuery) => void;
  deleteQuery: (id: number) => void;
  updateQueryName: (id: number, name: string) => void;
}

const SavedQueries: React.FC<SavedQueriesProps> = ({ queries, saveQuery, loadQuery, deleteQuery, updateQueryName }) => {
  const [queryName, setQueryName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId !== null && editInputRef.current) {
        editInputRef.current.focus();
        editInputRef.current.select();
    }
  }, [editingId]);

  const handleSave = () => {
    if (queryName.trim()) {
      saveQuery(queryName.trim());
      setQueryName('');
    }
  };

  const handleStartEdit = (query: SavedQuery) => {
    setEditingId(query.id);
    setEditingName(query.name);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleUpdateName = () => {
    if (editingId !== null && editingName.trim()) {
      updateQueryName(editingId, editingName.trim());
    }
    handleCancelEdit();
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
        handleUpdateName();
    } else if (e.key === 'Escape') {
        handleCancelEdit();
    }
  };

  return (
    <div>
      <h2 className="text-lg font-semibold text-light-text-primary dark:text-text-primary mb-3">
        Saved Queries
      </h2>
      <div className="flex gap-2 mb-3">
        <input
          type="text"
          value={queryName}
          onChange={e => setQueryName(e.target.value)}
          placeholder="New query name..."
          className="flex-grow bg-light-panel dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
        />
        <button
          onClick={handleSave}
          className="p-2 bg-secondary hover:bg-secondary-light rounded-md transition-colors disabled:bg-light-border dark:disabled:bg-border disabled:text-light-text-secondary dark:disabled:text-text-secondary"
          disabled={!queryName.trim()}
        >
          <SaveIcon className="w-4 h-4 text-white" />
        </button>
      </div>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {queries.map(query => (
          <div key={query.id} className="flex items-center justify-between p-2 bg-light-panel dark:bg-background-dark border border-light-border dark:border-border rounded-lg min-h-[40px]">
            {editingId === query.id ? (
              <input
                ref={editInputRef}
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onKeyDown={handleEditKeyDown}
                onBlur={handleUpdateName}
                className="flex-grow bg-light-background dark:bg-background-dark border border-secondary rounded-md px-2 py-1 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
              />
            ) : (
              <span className="text-sm truncate font-medium">{query.name}</span>
            )}
            <div className="flex items-center gap-2 flex-shrink-0 ml-2">
              {editingId === query.id ? (
                <>
                  <button onClick={handleUpdateName} className="text-accent-green hover:text-green-400 transition-colors" aria-label="Save new name">
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button onClick={handleCancelEdit} className="text-light-text-secondary dark:text-text-secondary hover:text-accent-red transition-colors" aria-label="Cancel editing">
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => loadQuery(query)} className="text-light-text-secondary dark:text-text-secondary hover:text-secondary-light transition-colors" aria-label={`Load query ${query.name}`}>
                    <LoadIcon className="w-4 h-4" />
                  </button>
                   <button onClick={() => handleStartEdit(query)} className="text-light-text-secondary dark:text-text-secondary hover:text-primary-light transition-colors" aria-label={`Rename query ${query.name}`}>
                    <EditIcon className="w-4 h-4" />
                  </button>
                  <button onClick={() => deleteQuery(query.id)} className="text-light-text-secondary dark:text-text-secondary hover:text-accent-red transition-colors" aria-label={`Delete query ${query.name}`}>
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default React.memo(SavedQueries);
