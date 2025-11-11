import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { ArrowUpIcon, ArrowDownIcon, ChevronDownIcon, ChevronRightIcon, EllipsisVerticalIcon, DownloadIcon, XCircleIcon, ColumnsIcon, FilterIcon, SearchIcon, EyeSlashIcon, PlusCircleIcon, MinusCircleIcon } from './Icons';
import FilterBanner from './FilterBanner';
import type { ColumnDetails, FormatType } from '../types';

interface PivotTableProps {
  pivotData: { headers: string[]; data: any[]; rowDimensions:string[] } | null;
  selection: { key: string; value: string | number } | null;
  onClearSelection: () => void;
  expandedRows: Set<string>;
  onToggleExpand: (key: string) => void;
  columnDetails: Record<string, ColumnDetails>;
  onExportData: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

type SortConfig = { key: string; direction: 'asc' | 'desc' };
type Filter = { operator: string; value: string };


// --- Start: Copied from DataTable.tsx ---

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


const parseNumericFilter = (filterText: string): { operator: string; value: number; value2?: number } | null => {
  const text = filterText.trim();
  if (text === '') return null;

  const rangeMatch = text.match(/^(-?\d+\.?\d*)\s*-\s*(-?\d+\.?\d*)$/);
  if (rangeMatch) {
    const val1 = parseFloat(rangeMatch[1]);
    const val2 = parseFloat(rangeMatch[2]);
    return { operator: 'between', value: Math.min(val1, val2), value2: Math.max(val1, val2) };
  }

  const operatorMatch = text.match(/^(>=|<=|<>|!=|>|<|=)/);
  let operator = '';
  let valueStr = text;

  if (operatorMatch) {
    operator = operatorMatch[0];
    valueStr = text.substring(operator.length).trim();
  }

  const value = parseFloat(valueStr);
  if (isNaN(value)) {
    return null;
  }
  if (operator === '') {
    operator = '=';
  }
  return { operator, value };
};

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

    const operators = columnDetails?.type === 'number' ? numericOperators : textOperators;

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
                    type={columnDetails?.type === 'number' ? 'number' : 'text'}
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
// --- End: Copied from DataTable.tsx ---


const formatValue = (value: any, format?: FormatType): string => {
    if (value === null || value === undefined || value === '') return '-';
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
            return numValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
        case 'text':
        default:
            return String(value);
    }
};

const PivotTableRow = React.memo(({ row, rowIndex, rowDimensionHeader, visibleValueHeaders, onToggleExpand, expandedRows, columnDetails }: {
    row: any;
    rowIndex: number;
    rowDimensionHeader: string;
    visibleValueHeaders: string[];
    onToggleExpand: (key: string) => void;
    expandedRows: Set<string>;
    columnDetails: Record<string, ColumnDetails>;
}) => {
    const isExpanded = expandedRows.has(row.key);
    const handleToggle = useCallback(() => onToggleExpand(row.key), [onToggleExpand, row.key]);

    const isOdd = rowIndex % 2 !== 0;
    const rowColorClass = row.isGroup
        ? 'font-bold bg-light-background/80 dark:bg-background-dark/50'
        : isOdd
            ? 'bg-light-background/80 dark:bg-background-dark'
            : 'bg-light-panel dark:bg-card';

    return (
        <tr className={`border-b border-light-border dark:border-border last:border-b-0 transition-colors hover:bg-secondary/10 ${rowColorClass}`}>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-light-text-primary dark:text-text-primary truncate" style={{ paddingLeft: `${row.level * 24 + 16}px` }}>
                <div className="flex items-center gap-1">
                    {row.isGroup && (
                        <button onClick={handleToggle} className="-ml-5 p-0.5 rounded-full hover:bg-light-border dark:hover:bg-border">
                            {isExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
                        </button>
                    )}
                    <span>{row.rowKeyValues[row.level]}</span>
                </div>
            </td>
            {visibleValueHeaders.map(h => {
                const match = h.match(/\((.*?)\)/);
                const fieldName = match ? match[1] : h.split('|')[0];
                const format = columnDetails[fieldName]?.format;
                return (
                    <td key={h} className={`px-4 py-3 whitespace-nowrap text-sm text-right truncate ${h.includes('SUBTOTAL') ? 'font-bold text-light-text-primary dark:text-text-primary' : 'text-light-text-secondary dark:text-text-secondary'}`}>
                        {formatValue(row.values[h], format)}
                    </td>
                )
            })}
        </tr>
    );
});


const PivotTable: React.FC<PivotTableProps> = ({ pivotData, selection, onClearSelection, expandedRows, onToggleExpand, columnDetails, onExportData, onExpandAll, onCollapseAll }) => {
    const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
    const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
    const [isLayoutFixed, setIsLayoutFixed] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const ROWS_PER_PAGE = 100;
    
    // --- State from DataTable ---
    const [orderedHeaders, setOrderedHeaders] = useState<string[]>([]);
    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set());
    const [filters, setFilters] = useState<Record<string, Filter>>({});
    const [inlineFilters, setInlineFilters] = useState<Record<string, string>>({});
    const debouncedInlineFilters = useDebounce(inlineFilters, 300);
    const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
    const [activeColumnMenu, setActiveColumnMenu] = useState<string | null>(null);
    const [activeFilterPopover, setActiveFilterPopover] = useState<string | null>(null);
    const [focusedFilterInput, setFocusedFilterInput] = useState<string | null>(null);

    // --- Refs ---
    const menuRef = useRef<HTMLDivElement>(null);
    const theadRowRef = useRef<HTMLTableRowElement>(null);
    const resizingRef = useRef({ isResizing: false, column: '', startX: 0, startWidth: 0 });
    const dragItem = useRef<string | null>(null);

    const { rowDimensionHeader, valueHeaders, allHeadersForDisplay } = useMemo(() => {
        if (!pivotData) return { rowDimensionHeader: '', valueHeaders: [], allHeadersForDisplay: [] };
        const rdHeader = pivotData.rowDimensions.join(' / ');
        const vHeaders = pivotData.headers;
        return {
            rowDimensionHeader: rdHeader,
            valueHeaders: vHeaders,
            allHeadersForDisplay: [rdHeader, ...vHeaders],
        };
    }, [pivotData]);
    
    useEffect(() => {
        if (pivotData) {
            setOrderedHeaders(allHeadersForDisplay);
            setVisibleColumns(new Set(allHeadersForDisplay));
        }
        setSortConfig(null);
        setColumnWidths({});
        setFilters({});
        setInlineFilters({});
        setIsLayoutFixed(false);
        setCurrentPage(1);
    }, [pivotData, allHeadersForDisplay]);

     useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setActiveColumnMenu(null);
                setActiveFilterPopover(null);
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
        setInlineFilters(prev => ({ ...prev, [header]: value }));
    }, []);

    const clearAllFilters = () => {
        setFilters({});
        setInlineFilters({});
    };

    const toggleColumnVisibility = (column: string) => {
      setVisibleColumns(prev => {
          const newSet = new Set(prev);
          if (newSet.has(column)) newSet.delete(column);
          else newSet.add(column);
          return newSet;
      });
    };
    
    const rowsToRender = useMemo(() => {
        if (!pivotData?.data) return [];
        let visibleRows = [];
        for (const row of pivotData.data) {
             if (row.level === -1) continue; // Skip root node
             if (row.level === 0) { visibleRows.push(row); continue; }
            
            const parentKey = row.key.substring(0, row.key.lastIndexOf('|'));
            if (expandedRows.has(parentKey)) {
                let allAncestorsExpanded = true;
                let currentKey = parentKey;
                while(currentKey.includes('|')) {
                    const ancestorKey = currentKey.substring(0, currentKey.lastIndexOf('|'));
                    if (!expandedRows.has(ancestorKey)) { allAncestorsExpanded = false; break; }
                    currentKey = ancestorKey;
                }
                if (allAncestorsExpanded) { visibleRows.push(row); }
            }
        }
        return visibleRows;
    }, [pivotData, expandedRows]);


    const processedTableData = useMemo(() => {
        let dataToProcess = rowsToRender;

        // Apply advanced and inline filters
        const activeAdvancedFilters = Object.entries(filters);
        const activeInlineFilters = Object.entries(debouncedInlineFilters).filter(([, value]) => value.trim() !== '');

        if (activeAdvancedFilters.length > 0 || activeInlineFilters.length > 0) {
            dataToProcess = dataToProcess.filter(row => {
                const advancedFilterMatch = activeAdvancedFilters.every(([header, filter]) => {
                    const cellValue = header === rowDimensionHeader ? row.rowKeyValues[row.level] : row.values[header];
                    if (cellValue == null) return false;
                    const { operator, value } = filter;
                    const isNumeric = columnDetails[header.split('(')[1]?.replace(')', '')]?.type === 'number'; // Heuristic for pivot headers
                    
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

                const inlineFilterMatch = activeInlineFilters.every(([header, filterValue]) => {
                    const cellValue = header === rowDimensionHeader ? row.rowKeyValues[row.level] : row.values[header];
                    if (cellValue == null) return false;
                    const isNumeric = columnDetails[header.split('(')[1]?.replace(')', '')]?.type === 'number';
                    
                    if (isNumeric) {
                        const parsedFilter = parseNumericFilter(filterValue);
                        if (!parsedFilter) return true;
                        const numValue = Number(cellValue);
                        if (isNaN(numValue)) return false;
                        const { operator, value, value2 } = parsedFilter;
                        switch (operator) {
                            case '>': return numValue > value;
                            case '<': return numValue < value;
                            case '>=': return numValue >= value;
                            case '<=': return numValue <= value;
                            case '=': return numValue === value;
                            case '!=': case '<>': return numValue !== value;
                            case 'between': return numValue >= value && numValue <= value2!;
                            default: return true;
                        }
                    } else {
                        return String(cellValue).toLowerCase().includes(filterValue.toLowerCase());
                    }
                });
                
                return advancedFilterMatch && inlineFilterMatch;
            });
        }
        
        if (sortConfig) {
            dataToProcess = [...dataToProcess].sort((a, b) => {
                const { key, direction } = sortConfig;
                let aValue = key === rowDimensionHeader ? a.rowKeyValues[a.level] : a.values[key];
                let bValue = key === rowDimensionHeader ? b.rowKeyValues[b.level] : b.values[key];
                if (a.level !== b.level) return 0;
                if (aValue == null) return 1; if (bValue == null) return -1;
                const dir = direction === 'asc' ? 1 : -1;
                if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * dir;
                return String(aValue).localeCompare(String(bValue)) * dir;
            });
        }

        return dataToProcess;
    }, [rowsToRender, sortConfig, filters, debouncedInlineFilters, rowDimensionHeader, columnDetails]);

    useEffect(() => { setCurrentPage(1); }, [processedTableData]);

    const totalPages = Math.ceil(processedTableData.length / ROWS_PER_PAGE);
    const paginatedData = useMemo(() => {
        if (processedTableData.length <= ROWS_PER_PAGE) return processedTableData;
        const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
        return processedTableData.slice(startIndex, startIndex + ROWS_PER_PAGE);
    }, [processedTableData, currentPage]);
    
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
        if (column === rowDimensionHeader) return;
        dragItem.current = column;
        e.dataTransfer.effectAllowed = 'move';
        e.currentTarget.classList.add('opacity-50');
    };

    const handleDragEnter = (e: React.DragEvent, column: string) => {
        if (column === rowDimensionHeader) return;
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
    const finalVisibleValueHeaders = useMemo(() => finalVisibleColumns.filter(h => h !== rowDimensionHeader), [finalVisibleColumns, rowDimensionHeader]);

    const renderHeader = (header: string) => {
        if (header === rowDimensionHeader) return header;
        const parts = header.split('|');
        const mainHeaderPart = parts[0];
        const subHeaderPart = parts.length > 1 ? parts.slice(1).join(' | ') : null;
        if (mainHeaderPart.includes('(')) {
            const match = mainHeaderPart.match(/(\w+)\((.+)\)/);
            if (match) {
                const [, agg, col] = match;
                if (subHeaderPart === 'SUBTOTAL') return <div className="text-right font-bold"><span className="text-xs font-normal text-light-text-secondary dark:text-text-secondary capitalize block">{agg} of {col}</span> Subtotal</div>
                if (subHeaderPart) return <div className="text-right"><span className="text-xs font-normal text-light-text-secondary dark:text-text-secondary capitalize block">{agg} of {col}</span> {subHeaderPart}</div>
                return mainHeaderPart;
            }
        }
        if (subHeaderPart === 'SUBTOTAL') return <div className="text-right font-bold">{mainHeaderPart} (Subtotal)</div>
        if (subHeaderPart) return <div className="text-right"><span className="text-xs font-normal text-light-text-secondary dark:text-text-secondary capitalize block">{mainHeaderPart}</span> {subHeaderPart}</div>
        return mainHeaderPart;
    };


    return (
        <div className="bg-light-panel dark:bg-card border border-light-border dark:border-border rounded-lg h-full flex flex-col">
            <div className="p-2 sm:p-4 border-b border-light-border dark:border-border flex justify-between items-center gap-4">
                <h3 className="text-lg font-semibold text-light-text-primary dark:text-text-primary">Pivot Table</h3>
                <div className="flex items-center gap-2" ref={menuRef}>
                    {(Object.keys(filters).length > 0 || Object.values(inlineFilters).some(v => v)) && (
                        <button onClick={clearAllFilters} className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border text-accent-red transition-colors">
                            <XCircleIcon className="w-4 h-4"/> Clear Filters
                        </button>
                    )}
                    {pivotData && pivotData.rowDimensions.length > 1 && (
                        <>
                            <button onClick={onExpandAll} className="flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">
                                <PlusCircleIcon className="w-3.5 h-3.5" />
                                <span>Expand All</span>
                            </button>
                            <button onClick={onCollapseAll} className="flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">
                                <MinusCircleIcon className="w-3.5 h-3.5" />
                                <span>Collapse All</span>
                            </button>
                        </>
                    )}
                    <button onClick={onExportData} className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">
                        <DownloadIcon className="w-4 h-4"/> Export
                    </button>
                </div>
            </div>
            {selection && <FilterBanner selection={selection} onClear={onClearSelection} />}
            
            <div className="flex-grow overflow-auto">
                {pivotData ? (
                    <table style={{ tableLayout: isLayoutFixed ? 'fixed' : 'auto', width: '100%' }}>
                        <colgroup>
                            {finalVisibleColumns.map(h => <col key={h} style={{ width: columnWidths[h] ? `${columnWidths[h]}px` : undefined }} />)}
                        </colgroup>
                        <thead onDragLeave={handleTheadDragLeave} className="bg-light-background/95 dark:bg-background-light/95 backdrop-blur-sm sticky top-0 z-10 select-none border-b border-light-border dark:border-border">
                            <tr ref={theadRowRef}>
                                {finalVisibleColumns.map((header, index) => {
                                    const isDimensionCol = header === rowDimensionHeader;
                                    const rawColName = isDimensionCol ? pivotData.rowDimensions[0] : header.split('(')[1]?.replace(')', '') || header.split('|')[0];
                                    const detailForCol = columnDetails[rawColName];

                                    return (
                                        <th 
                                            key={header}
                                            scope="col"
                                            draggable={!isDimensionCol}
                                            onDragStart={e => handleDragStart(e, header)}
                                            onDragEnter={e => handleDragEnter(e, header)}
                                            onDragEnd={handleDragEnd}
                                            onDragOver={e => e.preventDefault()}
                                            data-column={header}
                                            className={`px-4 py-3 text-left text-xs font-semibold text-light-text-primary dark:text-text-primary uppercase tracking-wider relative group transition-all duration-150 ${!isDimensionCol ? 'cursor-grab' : ''} ${index < finalVisibleColumns.length - 1 ? 'border-r border-light-border dark:border-border' : ''} ${dragOverColumn === header ? 'border-l-2 border-secondary' : ''}`}
                                        >
                                            <div className="flex items-center justify-between gap-1">
                                                <div onClick={() => handleSort(header)} className="flex-grow flex items-center gap-1 cursor-pointer truncate">
                                                    <span className="truncate">{renderHeader(header)}</span>
                                                    {sortConfig?.key === header && (sortConfig.direction === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-light-text-primary dark:text-text-primary flex-shrink-0" /> : <ArrowDownIcon className="w-3 h-3 text-light-text-primary dark:text-text-primary flex-shrink-0" />)}
                                                    {filters[header]?.value && <FilterIcon className="w-3 h-3 text-secondary flex-shrink-0" />}
                                                </div>
                                                {!isDimensionCol && (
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
                                                            <FilterPopover column={header} currentFilter={filters[header]} columnDetails={detailForCol} onApply={(filter) => handleFilterApply(header, filter)} onClose={() => setActiveFilterPopover(null)} />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <div onPointerDown={e => handlePointerDown(e, header)} className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize"/>
                                        </th>
                                    )
                                })}
                            </tr>
                            <tr>
                                {finalVisibleColumns.map((header, index) => {
                                  const isIconVisible = !inlineFilters[header] && focusedFilterInput !== header;
                                  return (
                                  <th key={`${header}-filter`} scope="col" className={`px-2 pt-1 pb-2 align-top font-normal ${index < finalVisibleColumns.length - 1 ? 'border-r border-light-border dark:border-border' : ''}`}>
                                    <div className="relative flex items-center">
                                      {isIconVisible && <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-text-secondary pointer-events-none" />}
                                      <input
                                        type="text" value={inlineFilters[header] || ''} onChange={e => handleInlineFilterChange(header, e.target.value)}
                                        onFocus={() => setFocusedFilterInput(header)} onBlur={() => setFocusedFilterInput(null)} placeholder=""
                                        className={`w-full bg-light-panel dark:bg-background-dark border border-light-border dark:border-border rounded-md py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none ${isIconVisible ? 'pl-9 pr-2' : 'px-2'}`}
                                        aria-label={`Filter by ${header}`}
                                      />
                                    </div>
                                  </th>
                                )})}
                            </tr>
                        </thead>
                        <tbody className="bg-light-panel dark:bg-card">
                            {paginatedData.length > 0 ? paginatedData.map((row, rowIndex) => (
                                <PivotTableRow
                                    key={row.key} row={row}
                                    rowIndex={rowIndex}
                                    rowDimensionHeader={rowDimensionHeader}
                                    visibleValueHeaders={finalVisibleValueHeaders}
                                    onToggleExpand={onToggleExpand} expandedRows={expandedRows} columnDetails={columnDetails}
                                />
                            )) : (
                                <tr>
                                    <td colSpan={finalVisibleColumns.length || 1} className="text-center py-8 text-light-text-secondary dark:text-text-secondary">
                                      {(Object.keys(filters).length > 0 || Object.values(inlineFilters).some(v => v)) ? 'No data matches the current filter(s).' : 'No data to display for this pivot configuration.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                ) : (
                    <div className="flex items-center justify-center h-full text-light-text-secondary dark:text-text-secondary">
                        <p>Configure fields to build a pivot table.</p>
                    </div>
                )}
            </div>
            {processedTableData.length > ROWS_PER_PAGE && (
              <div className="flex-shrink-0 p-2 px-4 border-t border-light-border dark:border-border flex items-center justify-between text-sm text-light-text-secondary dark:text-text-secondary">
                <span className="font-medium">
                  Total Rows: <span className="text-light-text-primary dark:text-text-primary">{processedTableData.length.toLocaleString()}</span>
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

export default React.memo(PivotTable);