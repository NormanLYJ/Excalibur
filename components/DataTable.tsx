import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import FilterBanner from './FilterBanner';
import { 
    ArrowUpIcon, ArrowDownIcon, EllipsisVerticalIcon, DownloadIcon,
    EyeIcon, EyeSlashIcon, ColumnsIcon, XCircleIcon, FilterIcon, SearchIcon 
} from './Icons';
import type { ColumnDetails, FormatType } from '../types';

interface DataTableProps {
  data: Record<string, any>[];
  selection: { key: string; value: string | number } | null;
  onClearSelection: () => void;
  columnDetails: Record<string, ColumnDetails>;
}

type SortConfig = { key: string; direction: 'asc' | 'desc' };
type Filter = { operator: string; value: string };

const useDebounce = <T,>(value: T, delay: number): T => {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
};


const formatValue = (value: any, format?: FormatType): string => {
    if (value === null || value === undefined || value === '') return '';
    if (String(value).startsWith('#')) return String(value);

    const numValue = Number(value);
    if (isNaN(numValue)) return String(value);

    switch (format) {
        case 'percentage':
            return numValue.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
        case 'currency':
            return numValue.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
        case 'number':
            if (numValue % 1 === 0) {
                return numValue.toLocaleString();
            }
            return numValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 4 });
        case 'text':
        default:
            return String(value);
    }
};

const exportToCsv = (filename: string, rows: Record<string, any>[], columns: string[]) => {
  if (!rows || rows.length === 0) {
    alert("No data to export.");
    return;
  }
  const separator = ',';
  const csvContent =
    columns.join(separator) +
    '\n' +
    rows.map(row => {
      return columns.map(k => {
        let cell = row[k] === null || row[k] === undefined ? '' : row[k];
        cell = cell instanceof Date
          ? cell.toLocaleString()
          : cell.toString().replace(/"/g, '""');
        if (cell.search(/("|,|\n)/g) >= 0) {
          cell = `"${cell}"`;
        }
        return cell;
      }).join(separator);
    }).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
};

const parseNumericFilter = (filterText: string): { operator: string; value: number; value2?: number } | null => {
  const text = filterText.trim();
  if (text === '') return null;

  // Check for range: e.g., "10-20", "-5 - 10"
  const rangeMatch = text.match(/^(-?\d+\.?\d*)\s*-\s*(-?\d+\.?\d*)$/);
  if (rangeMatch) {
    const val1 = parseFloat(rangeMatch[1]);
    const val2 = parseFloat(rangeMatch[2]);
    // Regex already validated these are numbers, so no need for isNaN
    return { operator: 'between', value: Math.min(val1, val2), value2: Math.max(val1, val2) };
  }

  // Check for operators: e.g., ">=10", "< 50"
  const operatorMatch = text.match(/^(>=|<=|<>|!=|>|<|=)/);
  let operator = '';
  let valueStr = text;

  if (operatorMatch) {
    operator = operatorMatch[0];
    valueStr = text.substring(operator.length).trim();
  }

  const value = parseFloat(valueStr);
  if (isNaN(value)) {
    return null; // Not a valid number after operator (or at all)
  }

  // If no operator was found, but it is a number, default to equals
  if (operator === '') {
    operator = '=';
  }

  return { operator, value };
};


const DataTableRow = React.memo(({ rowData, visibleColumns, columnDetails, isOdd }: { rowData: Record<string, any>, visibleColumns: string[], columnDetails: Record<string, ColumnDetails>, isOdd: boolean }) => {
  return (
    <tr className={`border-b border-light-border dark:border-border last:border-b-0 transition-colors ${isOdd ? 'bg-light-background/80 dark:bg-background-dark' : 'bg-light-panel dark:bg-card'} hover:bg-secondary/10`}>
      {visibleColumns.map(header => (
        <td key={header} className="px-4 py-2.5 whitespace-nowrap text-sm text-light-text-primary dark:text-text-primary truncate">
          {formatValue(rowData[header], columnDetails[header]?.format)}
        </td>
      ))}
    </tr>
  );
});

const textOperators = [
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does not contain' },
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Does not equal' },
  { value: 'starts_with', label: 'Starts with' },
  { value: 'ends_with', label: 'Ends with' },
];
const numericOperators = [
  { value: 'gt', label: '>' },
  { value: 'lt', label: '<' },
  { value: 'gte', label: '≥' },
  { value: 'lte', label: '≤' },
  { value: 'eq', label: '=' },
  { value: 'neq', label: '≠' },
];

const FilterPopover: React.FC<{
    column: string,
    currentFilter?: Filter,
    columnDetails: ColumnDetails,
    onApply: (filter: Filter) => void,
    onClose: () => void
}> = ({ column, currentFilter, columnDetails, onApply, onClose }) => {
    const [operator, setOperator] = useState(currentFilter?.operator || '');
    const [value, setValue] = useState(currentFilter?.value || '');
    const popoverRef = useRef<HTMLDivElement>(null);

    const operators = columnDetails.type === 'number' ? numericOperators : textOperators;

    useEffect(() => {
        if (!operator) {
            setOperator(operators[0].value);
        }
    }, [operator, operators]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    const handleApply = () => {
        if (value.trim()) {
            onApply({ operator, value });
        }
        onClose();
    };
    
    const handleClear = () => {
        onApply({ operator: '', value: '' });
        onClose();
    }

    return (
        <div ref={popoverRef} className="absolute top-full right-0 mt-2 w-64 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl z-20 p-3 space-y-3">
            <h4 className="font-semibold text-sm">Filter {column}</h4>
            <div>
                <label className="text-xs text-light-text-secondary dark:text-text-secondary">Condition</label>
                <select value={operator} onChange={e => setOperator(e.target.value)} className="w-full mt-1 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none">
                    {operators.map(op => <option key={op.value} value={op.value}>{op.label}</option>)}
                </select>
            </div>
             <div>
                <label className="text-xs text-light-text-secondary dark:text-text-secondary">Value</label>
                <input
                    type={columnDetails.type === 'number' ? 'number' : 'text'}
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    className="w-full mt-1 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                    autoFocus
                />
            </div>
            <div className="flex justify-end gap-2 pt-2">
                <button onClick={handleClear} className="px-3 py-1 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">Clear</button>
                <button onClick={handleApply} className="px-3 py-1 text-sm rounded-md bg-secondary text-white hover:bg-secondary-light transition-colors">Apply</button>
            </div>
        </div>
    );
};


const DataTable: React.FC<DataTableProps> = ({ data, selection, onClearSelection, columnDetails }) => {
  const [allHeaders, setAllHeaders] = useState<string[]>([]);
  const [orderedHeaders, setOrderedHeaders] = useState<string[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Record<string, Filter>>({});
  const [inlineFilters, setInlineFilters] = useState<Record<string, string>>({});
  const debouncedInlineFilters = useDebounce(inlineFilters, 300);
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [isLayoutFixed, setIsLayoutFixed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ROWS_PER_PAGE = 100;

  // --- Popover states ---
  const [activeColumnMenu, setActiveColumnMenu] = useState<string | null>(null);
  const [activeFilterPopover, setActiveFilterPopover] = useState<string | null>(null);
  const [isColumnsPopoverOpen, setIsColumnsPopoverOpen] = useState(false);
  const [focusedFilterInput, setFocusedFilterInput] = useState<string | null>(null);
  
  // --- Refs for UI interaction ---
  const menuRef = useRef<HTMLDivElement>(null);
  const columnsPopoverRef = useRef<HTMLDivElement>(null);
  const theadRowRef = useRef<HTMLTableRowElement>(null);
  const resizingRef = useRef({ isResizing: false, column: '', startX: 0, startWidth: 0 });
  const dragItem = useRef<string | null>(null);

  useEffect(() => {
    const headers = data.length > 0 ? Object.keys(data[0]) : [];
    setAllHeaders(headers);
    setOrderedHeaders(headers);
    setVisibleColumns(new Set(headers));
    setFilters({});
    setInlineFilters({});
    setSortConfig(null);
    setColumnWidths({});
    setIsLayoutFixed(false);
    setCurrentPage(1);
  }, [data]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
            setActiveColumnMenu(null);
            setActiveFilterPopover(null);
        }
        if (columnsPopoverRef.current && !columnsPopoverRef.current.contains(event.target as Node)) {
            setIsColumnsPopoverOpen(false);
        }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSort = useCallback((key: string) => {
    if (sortConfig && sortConfig.key === key) {
      setSortConfig(prev => prev?.direction === 'asc' ? { key, direction: 'desc' } : null);
    } else {
      setSortConfig({ key, direction: 'asc' });
    }
    setActiveColumnMenu(null);
  }, [sortConfig]);
  
  const handleFilterApply = useCallback((column: string, filter: Filter) => {
      setFilters(prev => {
          const newFilters = { ...prev };
          if (filter.value.trim() === '') {
              delete newFilters[column];
          } else {
              newFilters[column] = filter;
          }
          return newFilters;
      });
  }, []);

  const handleInlineFilterChange = useCallback((header: string, value: string) => {
    setInlineFilters(prev => ({
      ...prev,
      [header]: value,
    }));
  }, []);
  
  const clearAllFilters = () => {
    setFilters({});
    setInlineFilters({});
  };

  const toggleColumnVisibility = (column: string) => {
      setVisibleColumns(prev => {
          const newSet = new Set(prev);
          if (newSet.has(column)) {
              newSet.delete(column);
          } else {
              newSet.add(column);
          }
          return newSet;
      });
  };

  const processedData = useMemo(() => {
    let filteredData = [...data];

    // 1. Apply advanced popover filters
    const activeFilters = Object.entries(filters);
    if (activeFilters.length > 0) {
      filteredData = filteredData.filter(row => {
        return activeFilters.every(([header, filter]) => {
          const cellValue = row[header];
          if (cellValue === null || cellValue === undefined) return false;
          
          if (!filter || !filter.operator || filter.value === undefined) return true;
          const { operator, value } = filter;


          const isNumeric = columnDetails[header]?.type === 'number';
          if (isNumeric) {
            const numValue = Number(cellValue);
            const filterNum = Number(value);
            if (isNaN(numValue) || isNaN(filterNum)) return false;
            switch(operator) {
                case 'gt': return numValue > filterNum;
                case 'lt': return numValue < filterNum;
                case 'gte': return numValue >= filterNum;
                case 'lte': return numValue <= filterNum;
                case 'eq': return numValue === filterNum;
                case 'neq': return numValue !== filterNum;
                default: return true;
            }
          } else {
            const strValue = String(cellValue).toLowerCase();
            const filterStr = value.toLowerCase();
            switch(operator) {
                case 'contains': return strValue.includes(filterStr);
                case 'not_contains': return !strValue.includes(filterStr);
                case 'equals': return strValue === filterStr;
                case 'not_equals': return strValue !== filterStr;
                case 'starts_with': return strValue.startsWith(filterStr);
                case 'ends_with': return strValue.endsWith(filterStr);
                default: return true;
            }
          }
        });
      });
    }

    // 2. Apply inline text filters
    const activeInlineFilters = Object.entries(debouncedInlineFilters).filter(([, value]) => value.trim() !== '');
    if (activeInlineFilters.length > 0) {
      filteredData = filteredData.filter(row => {
        return activeInlineFilters.every(([header, filterValue]) => {
          const cellValue = row[header];
          if (cellValue === null || cellValue === undefined) {
            return false;
          }
          
          const columnDetail = columnDetails[header];
          if (columnDetail?.type === 'number') {
            const parsedFilter = parseNumericFilter(filterValue);
            if (!parsedFilter) {
              return true; // Not a valid numeric filter, so don't filter this column.
            }

            const numValue = Number(cellValue);
            if (isNaN(numValue)) return false; // Cell is not a number, can't match.

            const { operator, value, value2 } = parsedFilter;

            switch (operator) {
              case '>': return numValue > value;
              case '<': return numValue < value;
              case '>=': return numValue >= value;
              case '<=': return numValue <= value;
              case '=': return numValue === value;
              case '!=':
              case '<>': return numValue !== value;
              case 'between': return numValue >= value && numValue <= value2!;
              default: return true;
            }
          } else {
            return String(cellValue).toLowerCase().includes(filterValue.toLowerCase());
          }
        });
      });
    }

    // 3. Apply sorting
    if (!sortConfig) return filteredData;

    return [...filteredData].sort((a, b) => {
      const { key, direction } = sortConfig;
      const aValue = a[key];
      const bValue = b[key];
      if (aValue == null) return 1; if (bValue == null) return -1;
      const dir = direction === 'asc' ? 1 : -1;
      if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * dir;
      return String(aValue).localeCompare(String(bValue)) * dir;
    });
  }, [data, filters, debouncedInlineFilters, sortConfig, columnDetails]);

  useEffect(() => setCurrentPage(1), [processedData]);

  const totalPages = Math.ceil(processedData.length / ROWS_PER_PAGE);
  const paginatedData = useMemo(() => {
    if (processedData.length <= ROWS_PER_PAGE) return processedData;
    const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
    return processedData.slice(startIndex, startIndex + ROWS_PER_PAGE);
  }, [processedData, currentPage]);

  const handlePointerDown = useCallback((e: React.PointerEvent, column: string) => {
    e.preventDefault();
    if (!isLayoutFixed && theadRowRef.current) {
        const newWidths: Record<string, number> = {};
        theadRowRef.current.childNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
                const colName = node.dataset.column;
                if(colName) newWidths[colName] = node.offsetWidth;
            }
        });
        setColumnWidths(newWidths);
        setIsLayoutFixed(true); 
    }
    const thElement = (e.target as HTMLElement).closest('th');
    if (!thElement) return;
    resizingRef.current = { isResizing: true, column, startX: e.clientX, startWidth: columnWidths[column] || thElement.offsetWidth };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  }, [isLayoutFixed, columnWidths]);

  const handlePointerMove = useCallback((e: PointerEvent) => {
    if (!resizingRef.current.isResizing) return;
    const { startX, startWidth, column } = resizingRef.current;
    const newWidth = startWidth + (e.clientX - startX);
    setColumnWidths(prev => ({ ...prev, [column]: Math.max(newWidth, 80) }));
  }, []);

  const handlePointerUp = useCallback(() => {
    resizingRef.current.isResizing = false;
    document.body.style.cursor = 'default';
    document.body.style.userSelect = '';
    document.removeEventListener('pointermove', handlePointerMove);
  }, []);

  const handleDragStart = (e: React.DragEvent, column: string) => {
    dragItem.current = column;
    e.dataTransfer.effectAllowed = 'move';
    e.currentTarget.classList.add('opacity-50');
  };

  const handleDragEnter = (e: React.DragEvent, column: string) => {
    if (dragItem.current && dragItem.current !== column) {
      setDragOverColumn(column);
    }
  };

  const handleTheadDragLeave = (e: React.DragEvent) => {
    if (!theadRowRef.current?.contains(e.relatedTarget as Node)) {
        setDragOverColumn(null);
    }
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).classList.remove('opacity-50');
    if (dragItem.current && dragOverColumn && dragItem.current !== dragOverColumn) {
        setOrderedHeaders(prev => {
            const newHeaders = [...prev];
            const dragItemIndex = newHeaders.indexOf(dragItem.current!);
            const dragOverItemIndex = newHeaders.indexOf(dragOverColumn);
            newHeaders.splice(dragItemIndex, 1);
            newHeaders.splice(dragOverItemIndex, 0, dragItem.current!);
            return newHeaders;
        });
    }
    dragItem.current = null;
    setDragOverColumn(null);
  };

  const finalVisibleColumns = useMemo(() => orderedHeaders.filter(h => visibleColumns.has(h)), [orderedHeaders, visibleColumns]);

  if (!data) return <p className="text-light-text-secondary dark:text-text-secondary">No data to display.</p>;

  return (
    <div className="bg-light-panel dark:bg-card border border-light-border dark:border-border rounded-lg h-full flex flex-col">
        <div className="p-2 sm:p-4 border-b border-light-border dark:border-border flex justify-between items-center gap-4">
            <h3 className="text-lg font-semibold text-light-text-primary dark:text-text-primary">Query Results</h3>
            <div className="flex items-center gap-2" ref={menuRef}>
                {(Object.keys(filters).length > 0 || Object.values(inlineFilters).some(v => v)) && (
                    <button onClick={clearAllFilters} className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border text-accent-red transition-colors">
                        <XCircleIcon className="w-4 h-4"/>
                        Clear Filters
                    </button>
                )}
                <div className="relative" ref={columnsPopoverRef}>
                    <button onClick={() => setIsColumnsPopoverOpen(p => !p)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors" aria-haspopup="true" aria-expanded={isColumnsPopoverOpen}>
                        <ColumnsIcon className="w-4 h-4"/>
                        Columns
                    </button>
                    {isColumnsPopoverOpen && (
                        <div className="absolute top-full right-0 mt-2 w-64 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl z-20 p-2">
                           <ul className="flex-grow overflow-y-auto max-h-80 p-1">
                            {allHeaders.map(header => (
                                <li key={header} className="px-2 py-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded-md">
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input type="checkbox" checked={visibleColumns.has(header)} onChange={() => toggleColumnVisibility(header)} className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary" />
                                        {header}
                                    </label>
                                </li>
                            ))}
                           </ul>
                        </div>
                    )}
                </div>
                <button onClick={() => exportToCsv(`table_export_${new Date().toISOString()}.csv`, processedData, finalVisibleColumns)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">
                    <DownloadIcon className="w-4 h-4"/>
                    Export
                </button>
            </div>
        </div>
        
        {selection && <FilterBanner selection={selection} onClear={onClearSelection} />}
        
        <div className="overflow-auto flex-grow">
          <table style={{ tableLayout: isLayoutFixed ? 'fixed' : 'auto', width: '100%' }}>
            <colgroup>
                {finalVisibleColumns.map(h => <col key={h} style={{ width: columnWidths[h] ? `${columnWidths[h]}px` : undefined }} />)}
            </colgroup>
            <thead onDragLeave={handleTheadDragLeave} className="bg-light-background/95 dark:bg-background-light/95 backdrop-blur-sm sticky top-0 z-10 select-none border-b border-light-border dark:border-border">
              <tr ref={theadRowRef}>
                {finalVisibleColumns.map((header, index) => (
                  <th
                    key={header}
                    scope="col"
                    draggable
                    onDragStart={e => handleDragStart(e, header)}
                    onDragEnter={e => handleDragEnter(e, header)}
                    onDragEnd={handleDragEnd}
                    onDragOver={e => e.preventDefault()}
                    data-column={header}
                    className={`px-4 py-3 text-left text-xs font-semibold text-light-text-primary dark:text-text-primary uppercase tracking-wider relative group cursor-grab transition-all duration-150 ${index < finalVisibleColumns.length - 1 ? 'border-r border-light-border dark:border-border' : ''} ${dragOverColumn === header ? 'border-l-2 border-secondary' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                        <div onClick={() => handleSort(header)} className="flex-grow flex items-center gap-1 cursor-pointer truncate">
                            <span className="truncate">{header}</span>
                            {sortConfig?.key === header && (
                                sortConfig.direction === 'asc' 
                                    ? <ArrowUpIcon className="w-3 h-3 text-light-text-primary dark:text-text-primary flex-shrink-0" /> 
                                    : <ArrowDownIcon className="w-3 h-3 text-light-text-primary dark:text-text-primary flex-shrink-0" />
                            )}
                            {filters[header]?.value && <FilterIcon className="w-3 h-3 text-secondary flex-shrink-0" />}
                        </div>
                        <div className="relative" ref={activeColumnMenu === header ? menuRef : null}>
                            <button onClick={() => setActiveColumnMenu(activeColumnMenu === header ? null : header)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 -mr-2 rounded-full hover:bg-light-border dark:hover:bg-border">
                                <EllipsisVerticalIcon className="w-4 h-4" />
                            </button>
                            {activeColumnMenu === header && (
                                <div className="absolute top-full right-0 mt-2 w-56 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl z-20">
                                    <div className="p-1">
                                        <button onClick={() => handleSort(header)} className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark">
                                            {sortConfig?.key === header && sortConfig.direction === 'asc' ? <ArrowDownIcon className="w-4 h-4"/> : <ArrowUpIcon className="w-4 h-4"/>}
                                            <span>Sort {sortConfig?.key === header && sortConfig.direction === 'asc' ? "Descending" : "Ascending"}</span>
                                        </button>
                                        <button onClick={() => { setActiveFilterPopover(header); setActiveColumnMenu(null); }} className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark">
                                            <FilterIcon className="w-4 h-4"/>
                                            <span>Filter</span>
                                        </button>
                                        <div className="my-1 h-px bg-light-border dark:bg-border" />
                                        <button onClick={() => { toggleColumnVisibility(header); setActiveColumnMenu(null); }} className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark">
                                            <EyeSlashIcon className="w-4 h-4"/>
                                            <span>Hide Column</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                            {activeFilterPopover === header && (
                                <FilterPopover column={header} currentFilter={filters[header]} columnDetails={columnDetails[header]} onApply={(filter) => handleFilterApply(header, filter)} onClose={() => setActiveFilterPopover(null)} />
                            )}
                        </div>
                    </div>
                    <div
                        onPointerDown={e => handlePointerDown(e, header)}
                        className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize"
                    />
                  </th>
                ))}
              </tr>
               {/* Inline Filter Row */}
              <tr>
                {finalVisibleColumns.map((header, index) => {
                  const isIconVisible = !inlineFilters[header] && focusedFilterInput !== header;
                  return (
                  <th key={`${header}-filter`} scope="col" className={`px-2 pt-1 pb-2 align-top font-normal ${index < finalVisibleColumns.length - 1 ? 'border-r border-light-border dark:border-border' : ''}`}>
                    <div className="relative flex items-center">
                      {isIconVisible && (
                        <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-text-secondary pointer-events-none" />
                      )}
                      <input
                        type="text"
                        value={inlineFilters[header] || ''}
                        onChange={e => handleInlineFilterChange(header, e.target.value)}
                        onFocus={() => setFocusedFilterInput(header)}
                        onBlur={() => setFocusedFilterInput(null)}
                        placeholder=""
                        className={`w-full bg-light-panel dark:bg-background-dark border border-light-border dark:border-border rounded-md py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none ${isIconVisible ? 'pl-9 pr-2' : 'px-2'}`}
                        aria-label={`Filter by ${header}`}
                      />
                    </div>
                  </th>
                )})}
              </tr>
            </thead>
            <tbody>
              {paginatedData.length > 0 ? (
                paginatedData.map((row, rowIndex) => (
                  <DataTableRow key={rowIndex} rowData={row} visibleColumns={finalVisibleColumns} columnDetails={columnDetails} isOdd={rowIndex % 2 !== 0} />
                ))
              ) : (
                <tr>
                    <td colSpan={finalVisibleColumns.length || 1} className="text-center py-8 text-light-text-secondary dark:text-text-secondary">
                      No data matches the current filter(s).
                    </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {processedData.length > ROWS_PER_PAGE && (
          <div className="flex-shrink-0 p-2 px-4 border-t border-light-border dark:border-border flex items-center justify-between text-sm text-light-text-secondary dark:text-text-secondary">
            <span className="font-medium">
              Total Rows: <span className="text-light-text-primary dark:text-text-primary">{processedData.length.toLocaleString()}</span>
            </span>
            <div className="flex items-center gap-4">
              <span>Page {currentPage} of {totalPages}</span>
              <div className="flex gap-2">
                  <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1 rounded-md border border-light-border dark:border-border hover:bg-light-background dark:hover:bg-background-dark disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      Previous
                  </button>
                  <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1 rounded-md border border-light-border dark:border-border hover:bg-light-background dark:hover:bg-background-dark disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      Next
                  </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};

export default React.memo(DataTable);