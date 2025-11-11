

import React from 'react';
import { CloseIcon } from './Icons';

interface FilterBannerProps {
  selection: { key: string; value: string | number };
  onClear: () => void;
}

const FilterBanner: React.FC<FilterBannerProps> = ({ selection, onClear }) => {
  return (
    <div className="flex items-center justify-between gap-4 p-3 bg-secondary/10 border-b border-t border-secondary/20 text-secondary-light">
      <p className="text-sm font-medium">
        <span className="font-bold">Chart filter active:</span> {selection.key} = "{String(selection.value)}"
      </p>
      <button
        onClick={onClear}
        className="flex items-center gap-1.5 px-3 py-1 text-sm bg-secondary/20 hover:bg-secondary/30 rounded-md transition-colors"
        aria-label="Clear chart filter"
      >
        <CloseIcon className="w-4 h-4" />
        Clear
      </button>
    </div>
  );
};

export default React.memo(FilterBanner);