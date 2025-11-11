import React from 'react';
import type { CalculatedColumn, CalculatedMetric } from '../types';
import { PlusIcon, EditIcon, TrashIcon } from './Icons';

type Item = CalculatedColumn | CalculatedMetric;

interface CalculatedColumnPanelProps {
  type: 'column' | 'metric';
  items: Item[];
  onAdd: () => void;
  onEdit: (column: Item) => void;
  onDelete: (id: number) => void;
  onToggle?: (id: number) => void;
}

const CalculatedColumnPanel: React.FC<CalculatedColumnPanelProps> = ({ type, items, onAdd, onEdit, onDelete, onToggle }) => {
  const buttonText = type === 'column' ? 'Add Calculated Column' : 'Add Calculated Metric';

  return (
    <div className="mt-2">
      <div className="space-y-2">
        {items.map(item => (
          <div key={item.id} className="flex items-center justify-between p-2 pr-3 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-lg">
            <div>
              <p className="text-sm font-medium text-light-text-primary dark:text-text-primary">{item.name}</p>
              <code className="text-xs text-light-text-secondary dark:text-text-secondary truncate block max-w-[14rem]">{item.expression}</code>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={() => onEdit(item)} className="text-light-text-secondary dark:text-text-secondary hover:text-primary-light transition-colors" aria-label={`Edit ${type} ${item.name}`}>
                <EditIcon className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(item.id)} className="text-light-text-secondary dark:text-text-secondary hover:text-accent-red transition-colors" aria-label={`Delete ${type} ${item.name}`}>
                <TrashIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-sm text-center text-light-text-secondary dark:text-text-secondary py-4 capitalize">No {type}s yet.</p>
        )}
      </div>
      <button onClick={onAdd} className="mt-3 flex items-center text-sm text-secondary-light hover:text-primary-light transition-colors">
        <PlusIcon className="w-4 h-4 mr-1" />
        {buttonText}
      </button>
    </div>
  );
};

export default React.memo(CalculatedColumnPanel);