
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { Filter, ColumnDetails, DataSet } from '../types';
import { PlusIcon, TrashIcon, ChevronDownIcon, CodeBracketIcon, ClipboardIcon, ClipboardCheckIcon, ChevronLeftIcon, ChevronRightIcon } from './Icons';
import AddFilterModal from './AddFilterModal';

// --- Reusable Multi-Select Popover for Filters ---
const MultiSelectPopover: React.FC<{
    anchorEl: HTMLElement | null;
    onClose: () => void;
    options: string[];
    selectedOptions: string[];
    onSelectionChange: (newSelection: string[]) => void;
    columnName: string;
}> = ({ anchorEl, onClose, options, selectedOptions, onSelectionChange, columnName }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const popoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    if (!anchorEl) return null;

    const filteredOptions = options.filter(opt => opt.toLowerCase().includes(searchTerm.toLowerCase()));
    const isAllSelected = selectedOptions.length === options.length && options.length > 0;

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        onSelectionChange(e.target.checked ? options : []);
    };

    const handleValueToggle = (value: string) => {
        const newSelection = selectedOptions.includes(value)
            ? selectedOptions.filter(v => v !== value)
            : [...selectedOptions, value];
        onSelectionChange(newSelection);
    };
    
    const rect = anchorEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const popoverHeight = 320; // approximate height
    const positionStyle = spaceBelow > popoverHeight 
        ? { top: rect.bottom + 4 }
        : { bottom: window.innerHeight - rect.top + 4 };

    return (
        <div
            ref={popoverRef}
            className="fixed z-50 w-64 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl flex flex-col max-h-80"
            style={{
                ...positionStyle,
                left: Math.min(rect.left, window.innerWidth - 256 - 8),
            }}
        >
            <div className="p-2 border-b border-light-border dark:border-border">
                <input
                    type="text"
                    placeholder={`Search ${columnName}...`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                    autoFocus
                />
            </div>
            <ul className="flex-grow overflow-y-auto p-1">
                <li className="px-2 py-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded-md">
                     <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary" />
                        (Select All)
                    </label>
                </li>
                {filteredOptions.map(option => (
                    <li key={option} className="px-2 py-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded-md">
                         <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={selectedOptions.includes(option)} onChange={() => handleValueToggle(option)} className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary" />
                            {option}
                        </label>
                    </li>
                ))}
            </ul>
        </div>
    );
};


// --- Searchable Dropdown Component ---
interface SearchableDropdownProps {
  options: string[];
  selectedOption: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const SearchableDropdown: React.FC<SearchableDropdownProps> = React.memo(({ options, selectedOption, onChange, placeholder = "Select an option" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(option =>
    option.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (option: string) => {
    onChange(option);
    setSearchTerm('');
    setIsOpen(false);
  };

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
        setSearchTerm(''); // Clear search on open
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={toggleDropdown}
        className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-3 py-1.5 text-sm text-left flex justify-between items-center focus:ring-2 focus:ring-secondary focus:outline-none"
      >
        <span className={selectedOption ? 'text-light-text-primary dark:text-text-primary' : 'text-light-text-secondary dark:text-text-secondary'}>
            {selectedOption || placeholder}
        </span>
        <ChevronDownIcon className={`w-4 h-4 text-light-text-secondary dark:text-text-secondary transition-transform duration-200 ${isOpen ? 'transform rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-10 mt-1 w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md shadow-lg max-h-60 overflow-y-auto">
          <div className="p-2">
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
              autoFocus
            />
          </div>
          <ul className="py-1">
            {filteredOptions.length > 0 ? (
                filteredOptions.map(option => (
                    <li
                        key={option}
                        onClick={() => handleSelect(option)}
                        className="px-3 py-2 text-sm cursor-pointer hover:bg-light-background dark:hover:bg-background-dark"
                    >
                        {option}
                    </li>
                ))
            ) : (
                <li className="px-3 py-2 text-sm text-light-text-secondary dark:text-text-secondary text-center">No options found</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
});

// --- Optimized Filter Value Input Component ---
const FilterValueInput = React.memo(({ filter, columnDetail, onUpdate }: {
    filter: Filter;
    columnDetail?: ColumnDetails;
    onUpdate: (id: number, field: 'value', value: any) => void;
}) => {
    const [isPopoverOpen, setIsPopoverOpen] = useState(false);
    const anchorRef = useRef<HTMLButtonElement>(null);
    const isMultiSelect = ['in', 'not in'].includes(filter.operator);
    
    // Multi-select for string columns
    if (isMultiSelect && columnDetail?.type === 'string') {
        const selectedValues = Array.isArray(filter.value) ? filter.value : [];
        const allValues = columnDetail.uniqueValues || [];
        
        let buttonText = "Select values";
        if (selectedValues.length === allValues.length && allValues.length > 0) {
             buttonText = "All values selected";
        } else if (selectedValues.length === 1) {
            buttonText = selectedValues[0];
        } else if (selectedValues.length > 1) {
            buttonText = `${selectedValues.length} values selected`;
        }
        
        return (
            <>
                <button
                    ref={anchorRef}
                    type="button"
                    onClick={() => setIsPopoverOpen(true)}
                    className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-3 py-1.5 text-sm text-left flex justify-between items-center focus:ring-2 focus:ring-secondary focus:outline-none"
                >
                    <span className="truncate">{buttonText}</span>
                    <ChevronDownIcon className="w-4 h-4 text-light-text-secondary dark:text-text-secondary" />
                </button>
                {isPopoverOpen && (
                    <MultiSelectPopover
                        anchorEl={anchorRef.current}
                        onClose={() => setIsPopoverOpen(false)}
                        options={allValues}
                        selectedOptions={selectedValues}
                        onSelectionChange={(newSelection) => onUpdate(filter.id, 'value', newSelection)}
                        columnName={filter.column}
                    />
                )}
            </>
        )
    }
    
    const isDateTime = columnDetail?.type === 'datetime';
    const hourOptions = useMemo(() => Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')), []);
    const minuteOptions = useMemo(() => Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')), []);

    if (isDateTime) {
        if (filter.operator === 'between') {
            const value = (typeof filter.value === 'object' && filter.value !== null && !Array.isArray(filter.value)) ? filter.value as { start: string, end: string } : { start: '', end: '' };
            const handleDateTimeChange = (part: 'start' | 'end', type: 'date' | 'hour' | 'minute', newValue: string) => {
                const currentValue = (typeof filter.value === 'object' && filter.value !== null && !Array.isArray(filter.value)) ? filter.value as { start: string, end: string } : { start: '', end: '' };
                const currentPartValue = currentValue[part] || 'T';
                const [currentDate, currentTime] = currentPartValue.split('T');
                const [currentHour, currentMinute] = (currentTime || '00:00').split(':');
            
                let newDateTimeString: string;
                if (type === 'date') {
                    newDateTimeString = `${newValue}T${currentTime || '00:00'}`;
                } else if (type === 'hour') {
                    newDateTimeString = `${currentDate || ''}T${newValue}:${currentMinute || '00'}`;
                } else { // type === 'minute'
                    newDateTimeString = `${currentDate || ''}T${currentHour || '00'}:${newValue}`;
                }
                onUpdate(filter.id, 'value', { ...currentValue, [part]: newDateTimeString });
            };

            const [startDate, startTime] = (value.start || 'T').split('T');
            const [startHour, startMinute] = (startTime || '00:00').split(':');
            const [endDate, endTime] = (value.end || 'T').split('T');
            const [endHour, endMinute] = (endTime || '00:00').split(':');

            return (
                <div className="space-y-2">
                    <div className="flex gap-2 items-center">
                        <span className="text-xs font-medium text-light-text-secondary dark:text-text-secondary w-8 flex-shrink-0">Start</span>
                        <input type="date" value={startDate || ''} onChange={(e) => handleDateTimeChange('start', 'date', e.target.value)} className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none" />
                        <select value={startHour || '00'} onChange={(e) => handleDateTimeChange('start', 'hour', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                            {hourOptions.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                        <select value={startMinute || '00'} onChange={(e) => handleDateTimeChange('start', 'minute', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                            {minuteOptions.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                    <div className="flex gap-2 items-center">
                        <span className="text-xs font-medium text-light-text-secondary dark:text-text-secondary w-8 flex-shrink-0">End</span>
                        <input type="date" value={endDate || ''} onChange={(e) => handleDateTimeChange('end', 'date', e.target.value)} className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none" />
                        <select value={endHour || '00'} onChange={(e) => handleDateTimeChange('end', 'hour', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                            {hourOptions.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                        <select value={endMinute || '00'} onChange={(e) => handleDateTimeChange('end', 'minute', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                            {minuteOptions.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                </div>
            );
        }

        const handleSingleDateTimeChange = (type: 'date' | 'hour' | 'minute', newValue: string) => {
            const currentDateTimeString = (typeof filter.value === 'string' ? filter.value : '') || 'T';
            const [currentDate, currentTime] = currentDateTimeString.split('T');
            const [currentHour, currentMinute] = (currentTime || '00:00').split(':');
            
            let newDateTimeString: string;
            if (type === 'date') {
                newDateTimeString = `${newValue}T${currentTime || '00:00'}`;
            } else if (type === 'hour') {
                newDateTimeString = `${currentDate || ''}T${newValue}:${currentMinute || '00'}`;
            } else { // type === 'minute'
                newDateTimeString = `${currentDate || ''}T${currentHour || '00'}:${newValue}`;
            }
            onUpdate(filter.id, 'value', newDateTimeString);
        };
        
        const [currentDate, currentTime] = (typeof filter.value === 'string' ? filter.value.split('T') : ['', '']);
        const [currentHour, currentMinute] = (currentTime || '00:00').split(':');

        return (
             <div className="flex gap-2 items-center">
                <input type="date" value={currentDate || ''} onChange={(e) => handleSingleDateTimeChange('date', e.target.value)} className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none" />
                <select value={currentHour || '00'} onChange={(e) => handleSingleDateTimeChange('hour', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                    {hourOptions.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
                <select value={currentMinute || '00'} onChange={(e) => handleSingleDateTimeChange('minute', e.target.value)} className="w-20 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                    {minuteOptions.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
            </div>
        )
    }

    const isCategorical = columnDetail?.type === 'string' && !!columnDetail.uniqueValues;
    if (isCategorical) {
        return (
             <SearchableDropdown options={columnDetail.uniqueValues || []} selectedOption={String(filter.value)} onChange={(value) => onUpdate(filter.id, 'value', value)} placeholder="Select Value" />
        )
    }
    return (
         <input type="text" placeholder="Value" value={String(filter.value)} onChange={(e) => onUpdate(filter.id, 'value', e.target.value)} className="w-full bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none" />
    )
});


// --- Filter Row Component (Memoized for performance) ---
interface FilterRowProps {
    filter: Filter;
    columnDetails: Record<string, ColumnDetails>;
    availableColumns: string[];
    onUpdate: (id: number, field: keyof Omit<Filter, 'id'>, value: any) => void;
    onRemove: (id: number) => void;
    onColumnChange: (id: number, value: string) => void;
}

const FilterRow = React.memo<FilterRowProps>(({ filter, columnDetails, availableColumns, onUpdate, onRemove, onColumnChange }) => {
    const columnDetail = filter.column ? columnDetails[filter.column] : undefined;

    const operators = useMemo(() => {
        if (columnDetail?.type === 'datetime') return ['=', 'after', 'before', 'between'];
        if (columnDetail?.type === 'number') return ['=', '<>', '>', '<', '>=', '<='];
        if (columnDetail?.type === 'string') return ['in', 'not in', '=', '<>'];
        return ['=', '<>'];
    }, [columnDetail]);

    const handleColumnChange = useCallback((value: string) => onColumnChange(filter.id, value), [filter.id, onColumnChange]);
    const handleOperatorChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => onUpdate(filter.id, 'operator', e.target.value), [filter.id, onUpdate]);
    const handleRemove = useCallback(() => onRemove(filter.id), [filter.id, onRemove]);

    return (
        <div className="p-3 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-lg space-y-2">
            <div className="flex items-center gap-2">
                <div className="flex-grow">
                    <SearchableDropdown
                        options={availableColumns}
                        selectedOption={filter.column}
                        onChange={handleColumnChange}
                        placeholder="Select Column"
                    />
                </div>
            </div>
            <div className={`grid ${filter.operator === 'between' ? 'grid-cols-1' : 'grid-cols-6'} gap-2 items-center`}>
                <select
                    value={filter.operator}
                    onChange={handleOperatorChange}
                    className="col-span-2 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                >
                    {operators.map(op => <option key={op} value={op}>{op}</option>)}
                </select>
                <div className={`${filter.operator === 'between' ? 'col-span-1' : 'col-span-4'}`}>
                    <FilterValueInput filter={filter} columnDetail={columnDetail} onUpdate={onUpdate} />
                </div>
            </div>
             <div className="flex justify-end pt-1">
                 <button 
                    onClick={handleRemove} 
                    className="p-1 rounded-full text-light-text-secondary dark:text-text-secondary hover:text-accent-red hover:bg-red-500/10 transition-colors flex-shrink-0" 
                    aria-label="Remove filter"
                >
                    <TrashIcon className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
});


// --- Filter Panel Component ---
interface FilterPanelProps {
  filters: Filter[];
  setFilters: React.Dispatch<React.SetStateAction<Filter[]>>;
  columnDetails: Record<string, ColumnDetails>;
  activeDataset: DataSet;
  query: string;
  toggleControlPanel: () => void;
  isControlPanelOpen: boolean;
}

const FilterPanel: React.FC<FilterPanelProps> = ({ filters, setFilters, columnDetails, activeDataset, query, toggleControlPanel, isControlPanelOpen }) => {
  const availableColumns = Object.keys(columnDetails);
  const [isQueryVisible, setIsQueryVisible] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [isAddFilterModalOpen, setIsAddFilterModalOpen] = useState(false);

  const datasetLabel = useMemo(() => {
    if (activeDataset === 'transactions') return 'Transactions';
    if (activeDataset === 'rfq_orders') return 'RFQ Orders';
    return '';
  }, [activeDataset]);

  const handleAddFilters = useCallback((selectedColumns: string[]) => {
    const newFilters: Filter[] = selectedColumns.map(column => {
        const details = columnDetails[column];
        let defaultOperator = '=';
        let defaultValue: Filter['value'] = '';

        if (details?.type === 'datetime') {
            defaultOperator = 'after';
        } else if (details?.type === 'string') {
            defaultOperator = 'in';
            defaultValue = [];
        }

        return {
            id: Date.now() + Math.random(),
            column,
            operator: defaultOperator,
            value: defaultValue,
        };
    });
    setFilters(prevFilters => [...prevFilters, ...newFilters]);
    setIsAddFilterModalOpen(false);
  }, [columnDetails, setFilters]);

  const updateFilter = useCallback((id: number, field: keyof Omit<Filter, 'id'>, value: any) => {
    setFilters(prevFilters => prevFilters.map(filter => {
      if (filter.id !== id) return filter;
      
      const updatedFilter = { ...filter, [field]: value };

      if (field === 'operator') {
        const oldOperator = filter.operator;
        const newOperator = value;
        const columnDetail = columnDetails[filter.column];

        if (columnDetail?.type === 'datetime') {
            if (newOperator === 'between' && oldOperator !== 'between') {
                updatedFilter.value = { start: '', end: '' };
            } else if (newOperator !== 'between' && oldOperator === 'between') {
                updatedFilter.value = '';
            }
        }
        
        const isMultiSelectOp = ['in', 'not in'].includes(newOperator);
        const wasMultiSelectOp = ['in', 'not in'].includes(oldOperator);

        if (isMultiSelectOp && !wasMultiSelectOp) {
          updatedFilter.value = [];
        } else if (!isMultiSelectOp && wasMultiSelectOp) {
          updatedFilter.value = '';
        }
      }
      return updatedFilter;
    }));
  }, [setFilters, columnDetails]);
  
  const handleColumnChange = useCallback((id: number, newColumn: string) => {
    const details = columnDetails[newColumn];
    let defaultOperator = '=';
    let defaultValue: Filter['value'] = '';
    if (details?.type === 'datetime') {
        defaultOperator = 'after';
    } else if (details?.type === 'string') {
        defaultOperator = 'in';
        defaultValue = [];
    }
    setFilters(
        prevFilters => prevFilters.map(f =>
          f.id === id ? { ...f, column: newColumn, operator: defaultOperator, value: defaultValue } : f
        )
      );
  }, [setFilters, columnDetails]);

  const removeFilter = useCallback((id: number) => {
    setFilters(prevFilters => prevFilters.filter(filter => filter.id !== id));
  }, [setFilters]);
  
  const handleCopyQuery = useCallback(() => {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopyStatus('copied');
    const timer = setTimeout(() => {
      setCopyStatus('idle');
    }, 2000);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
            <button
                onClick={toggleControlPanel}
                className="p-1 rounded-md hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors hidden md:flex"
                title={isControlPanelOpen ? 'Collapse Filter Panel' : 'Expand Filter Panel'}
                aria-label={isControlPanelOpen ? 'Collapse Filter Panel' : 'Expand Filter Panel'}
            >
                {isControlPanelOpen ? <ChevronLeftIcon className="w-5 h-5" /> : <ChevronRightIcon className="w-5 h-5" />}
            </button>
            <h2 className="text-lg font-semibold text-light-text-primary dark:text-text-primary">
              Filters ({datasetLabel})
            </h2>
        </div>
        <button
          onClick={() => setIsQueryVisible(p => !p)}
          className="p-1 rounded-full text-light-text-secondary dark:text-text-secondary hover:bg-light-border dark:hover:bg-border hover:text-light-text-primary dark:hover:text-text-primary transition-colors"
          title={isQueryVisible ? "Hide KDB+ Query" : "Show KDB+ Query"}
          aria-expanded={isQueryVisible}
        >
          <CodeBracketIcon className="w-5 h-5" />
        </button>
      </div>

      {isQueryVisible && query && (
        <div className="mb-4 p-3 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-lg relative transition-all">
          <h3 className="text-xs font-semibold text-light-text-secondary dark:text-text-secondary mb-2">Generated KDB+ Query</h3>
          <pre className="text-xs font-mono whitespace-pre-wrap break-all text-secondary-light bg-light-panel dark:bg-background-light p-2 rounded-md">
            <code>{query}</code>
          </pre>
          <button
            onClick={handleCopyQuery}
            className="absolute top-2 right-2 flex items-center gap-1.5 px-2 py-1 text-xs rounded-md bg-light-panel dark:bg-background-light border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors"
          >
            {copyStatus === 'copied' ? (
              <>
                <ClipboardCheckIcon className="w-3.5 h-3.5 text-accent-green" />
                <span className="text-accent-green">Copied!</span>
              </>
            ) : (
              <>
                <ClipboardIcon className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className="space-y-3">
        {filters.map(filter => (
          <FilterRow
            key={filter.id}
            filter={filter}
            columnDetails={columnDetails}
            availableColumns={availableColumns}
            onUpdate={updateFilter}
            onRemove={removeFilter}
            onColumnChange={handleColumnChange}
          />
        ))}
      </div>
      <button onClick={() => setIsAddFilterModalOpen(true)} className="mt-3 flex items-center text-sm text-secondary-light hover:text-primary-light transition-colors">
        <PlusIcon className="w-4 h-4 mr-1" />
        Add Filter
      </button>

      <AddFilterModal
        isOpen={isAddFilterModalOpen}
        onClose={() => setIsAddFilterModalOpen(false)}
        availableColumns={availableColumns}
        onAdd={handleAddFilters}
      />
    </div>
  );
};

export default React.memo(FilterPanel);