import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import type { ViewMode, AnalysisConfig, ChartType, QueryResult, ValueField, AggregationType, ColumnDetails, CalculatedMetric } from '../types';
import { ChevronRightIcon, FilterIcon,
    ChartIcon, StackedBarIcon, NormalizedBarIcon,
    HorizontalBarIcon, StackedHorizontalBarIcon, NormalizedHorizontalBarIcon,
    PieChartIcon, DoughnutChartIcon,
    LineChartIcon,
    AreaChartIcon, StackedAreaIcon, NormalizedAreaIcon,
    ScatterIcon, BubbleChartIcon,
    HistogramIcon,
    TrashIcon,
} from './Icons';

// --- Chart Selector Configuration ---
const chartCategories = {
    column: {
        label: 'Column',
        description: 'Column Charts: Use vertical bars to compare values across categories.',
        icon: ChartIcon,
        types: [
            { type: 'bar' as ChartType, label: 'Clustered Column', icon: ChartIcon, description: 'Compares values across categories using vertical bars.' },
            { type: 'stacked_bar' as ChartType, label: 'Stacked Column', icon: StackedBarIcon, description: 'Shows the relationship of individual items to the whole, using stacked vertical bars.' },
            { type: 'normalized_bar' as ChartType, label: '100% Stacked Column', icon: NormalizedBarIcon, description: 'Shows the relative percentage of multiple data series in stacked columns, where the total of each stacked column is always 100%.' },
        ]
    },
    bar: {
        label: 'Bar',
        description: 'Bar Charts: Use horizontal bars to compare values across categories. Good for long category labels.',
        icon: HorizontalBarIcon,
        types: [
            { type: 'horizontal_bar' as ChartType, label: 'Clustered Bar', icon: HorizontalBarIcon, description: 'Compares values across categories using horizontal bars.' },
            { type: 'stacked_horizontal_bar' as ChartType, label: 'Stacked Bar', icon: StackedHorizontalBarIcon, description: 'Shows the relationship of individual items to the whole, using stacked horizontal bars.' },
            { type: 'normalized_horizontal_bar' as ChartType, label: '100% Stacked Bar', icon: NormalizedHorizontalBarIcon, description: 'Shows the relative percentage of multiple data series in stacked bars, where the total of each stacked bar is always 100%.' },
        ]
    },
    pie: {
        label: 'Pie',
        description: 'Pie & Doughnut Charts: Show proportions of a whole. Best for a small number of categories.',
        icon: PieChartIcon,
        types: [
            { type: 'pie' as ChartType, label: 'Pie', icon: PieChartIcon, description: 'Displays contribution of each value to a total. Best for a small number of categories.' },
            { type: 'doughnut' as ChartType, label: 'Doughnut', icon: DoughnutChartIcon, description: 'Similar to a pie chart, but can contain multiple series.' },
        ]
    },
    line: {
        label: 'Line',
        description: 'Line Charts: Ideal for showing trends over time or ordered categories.',
        icon: LineChartIcon,
        types: [
            { type: 'line' as ChartType, label: 'Line', icon: LineChartIcon, description: 'Shows trends over time or ordered categories.' },
        ]
    },
    area: {
        label: 'Area',
        description: 'Area Charts: Similar to line charts, but emphasize the volume or magnitude of change over time.',
        icon: AreaChartIcon,
        types: [
            { type: 'area' as ChartType, label: 'Area', icon: AreaChartIcon, description: 'Emphasizes the magnitude of change over time.' },
            { type: 'stacked_area' as ChartType, label: 'Stacked Area', icon: StackedAreaIcon, description: 'Shows the trend of the contribution of each value over time.' },
            { type: 'normalized_area' as ChartType, label: '100% Stacked Area', icon: NormalizedAreaIcon, description: 'Shows the trend of the percentage each value contributes over time.' },
        ]
    },
    scatter: {
        label: 'Scatter',
        description: 'Scatter & Bubble Charts: Display relationships between numeric variables.',
        icon: ScatterIcon,
        types: [
            { type: 'scatter' as ChartType, label: 'Scatter', icon: ScatterIcon, description: 'Displays relationships between two numeric variables.' },
            { type: 'bubble' as ChartType, label: 'Bubble', icon: BubbleChartIcon, description: 'Displays relationships between three numeric variables. The third variable determines the bubble size.' },
        ]
    },
    histogram: {
        label: 'Histogram',
        description: 'Histogram: Represents the distribution of numerical data.',
        icon: HistogramIcon,
        types: [
            { type: 'histogram' as ChartType, label: 'Histogram', icon: HistogramIcon, description: 'Represents the distribution of numerical data.' },
        ]
    }
};

type ChartCategory = keyof typeof chartCategories;


// --- Reusable Filter Popover ---
const FilterPopover: React.FC<{
    anchorEl: HTMLElement | null;
    onClose: () => void;
    column: string;
    allValues: string[];
    selectedValues: string[];
    onSelectionChange: (newValues: string[]) => void;
}> = ({ anchorEl, onClose, column, allValues, selectedValues, onSelectionChange }) => {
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

    const filteredValues = allValues.filter(v => v.toLowerCase().includes(searchTerm.toLowerCase()));
    const isAllSelected = selectedValues.length === allValues.length && allValues.length > 0;

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        onSelectionChange(e.target.checked ? allValues : []);
    };
    
    const handleValueToggle = (value: string) => {
        const newSelection = selectedValues.includes(value)
            ? selectedValues.filter(v => v !== value)
            : [...selectedValues, value];
        onSelectionChange(newSelection);
    };
    
    const rect = anchorEl.getBoundingClientRect();

    return (
        <div 
            ref={popoverRef}
            className="fixed z-50 w-64 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl flex flex-col"
            style={{
                top: rect.bottom + 4,
                left: Math.min(rect.left, window.innerWidth - 256 - 8), // Ensure it doesn't go off-screen
            }}
        >
            <div className="p-2 border-b border-light-border dark:border-border">
                <input
                    type="text"
                    placeholder={`Search ${column}...`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                />
            </div>
            <ul className="flex-grow overflow-y-auto max-h-60 p-1">
                <li className="px-2 py-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded-md">
                     <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary" />
                        (Select All)
                    </label>
                </li>
                {filteredValues.map(value => (
                    <li key={value} className="px-2 py-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded-md">
                         <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={selectedValues.includes(value)} onChange={() => handleValueToggle(value)} className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary" />
                            {value}
                        </label>
                    </li>
                ))}
            </ul>
        </div>
    );
};


interface ConfigPanelProps {
    viewMode: ViewMode;
    isOpen: boolean;
    onClose: () => void;
    allColumns: string[];
    columnDetails: Record<string, ColumnDetails>;
    analysisConfig: AnalysisConfig;
    setAnalysisConfig: React.Dispatch<React.SetStateAction<AnalysisConfig>>;
    yAxisKeys: (string|number)[];
    processedQueryResult: QueryResult | null;
    width: number;
    setWidth: (width: number) => void;
    isMobile: boolean;
    calculatedMetrics: CalculatedMetric[];
}

const getChartCategory = (chartType: ChartType): ChartCategory => {
    for (const key in chartCategories) {
        const category = chartCategories[key as ChartCategory];
        if (category.types.some(t => t.type === chartType)) {
            return key as ChartCategory;
        }
    }
    return 'column';
};

type DropZone = 'rows' | 'columns' | 'values';

const ConfigPanel: React.FC<ConfigPanelProps> = ({
    viewMode,
    isOpen,
    onClose,
    allColumns,
    columnDetails,
    analysisConfig,
    setAnalysisConfig,
    processedQueryResult,
    width,
    setWidth,
    isMobile,
    calculatedMetrics,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [openFilterPopover, setOpenFilterPopover] = useState<string | null>(null);
    const [popoverAnchorEl, setPopoverAnchorEl] = useState<HTMLElement | null>(null);
    const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);
    const [dragOverZone, setDragOverZone] = useState<DropZone | null>(null);
    
    const [selectedChartCategory, setSelectedChartCategory] = useState<ChartCategory>(getChartCategory(analysisConfig.chartType));

    useEffect(() => {
        setSelectedChartCategory(getChartCategory(analysisConfig.chartType));
    }, [analysisConfig.chartType]);

    const handlePointerMove = useCallback((e: PointerEvent) => {
        if (!resizeRef.current) return;
        const { startX, startWidth } = resizeRef.current;
        const deltaX = e.clientX - startX;
        const newWidth = startWidth - deltaX; // Resizing from the left
        const minWidth = 320;
        const maxWidth = 800;
        setWidth(Math.max(minWidth, Math.min(newWidth, maxWidth)));
    }, [setWidth]);

    const handlePointerUp = useCallback(() => {
        resizeRef.current = null;
        document.body.style.cursor = 'default';
        document.removeEventListener('pointermove', handlePointerMove);
    }, [handlePointerMove]);

    useEffect(() => {
        // When a filter popover is opened for a column whose values haven't been loaded yet...
        if (openFilterPopover && analysisConfig.filterValues[openFilterPopover] === undefined) {
            if (processedQueryResult?.data) {
                // ...calculate all unique values for that column from the current dataset.
                const values = new Set(processedQueryResult.data.map(row => String(row[openFilterPopover])));
                const uniqueValuesForColumn = Array.from(values).sort();
                
                // Then, update the state to initialize this filter with all values selected by default.
                // This triggers a re-render and populates the popover.
                setAnalysisConfig(prev => ({
                    ...prev,
                    filterValues: {
                        ...prev.filterValues,
                        [openFilterPopover]: uniqueValuesForColumn,
                    }
                }));
            }
        }
    }, [openFilterPopover, analysisConfig.filterValues, processedQueryResult, setAnalysisConfig]);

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

    const filteredAllColumns = useMemo(() => {
        return allColumns
            .filter(c => c.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [allColumns, searchTerm]);
    
    const handleFieldToggle = useCallback((columnName: string) => {
        const isNumeric = columnDetails[columnName]?.type === 'number';
        
        setAnalysisConfig(prev => {
            const newConfig: AnalysisConfig = JSON.parse(JSON.stringify(prev));

            const isInRows = prev.rows.includes(columnName);
            const isInCols = prev.columns.includes(columnName);
            const isInValues = prev.values.some(v => v.name === columnName);
            const isCurrentlySelected = isInRows || isInCols || isInValues;

            // Remove from all possible locations to reset
            newConfig.rows = newConfig.rows.filter(c => c !== columnName);
            newConfig.columns = newConfig.columns.filter(c => c !== columnName);
            newConfig.values = newConfig.values.filter(v => v.name !== columnName);

            if (isCurrentlySelected) { // UN-selecting
                // If the primary row was removed and columns exist, promote the first column
                if (isInRows && newConfig.rows.length === 0 && newConfig.columns.length > 0) {
                    newConfig.rows.push(newConfig.columns.shift()!);
                }
            } else { // ADDING
                if (isNumeric) {
                    const isMetric = calculatedMetrics.some(m => m.name === columnName);
                    newConfig.values.push({ name: columnName, agg: isMetric ? 'metric' : 'sum' });
                } else { // isCategorical
                    if (newConfig.rows.length === 0) {
                        newConfig.rows.push(columnName);
                    } else {
                        newConfig.columns.push(columnName);
                    }
                }
            }
            return newConfig;
        });
    }, [columnDetails, setAnalysisConfig, calculatedMetrics]);


    const handleUpdateValueAgg = (name: string, agg: AggregationType) => {
        setAnalysisConfig(prev => ({
            ...prev,
            values: prev.values.map(v => v.name === name ? { ...v, agg } : v)
        }));
    };
    
    const handleFilterClick = (e: React.MouseEvent<HTMLButtonElement>, column: string) => {
        e.stopPropagation();
        setPopoverAnchorEl(e.currentTarget);
        setOpenFilterPopover(openFilterPopover === column ? null : column);
    };

    const handleAddFilter = (columnName: string) => {
        if (!columnName || analysisConfig.filters.includes(columnName)) return;
        setAnalysisConfig(prev => ({
            ...prev,
            filters: [...prev.filters, columnName]
        }));
    };

    const handleRemoveFilter = (columnName: string) => {
        setAnalysisConfig(prev => {
            const newConfig = { ...prev };
            newConfig.filters = newConfig.filters.filter(f => f !== columnName);
            delete newConfig.filterValues[columnName];
            return newConfig;
        });
    };

    // --- Drag and Drop Handlers ---
    const handleDragStart = (e: React.DragEvent, field: string, from: 'list' | DropZone) => {
        e.dataTransfer.setData('application/json', JSON.stringify({ field, from }));
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDragEnter = (e: React.DragEvent, zone: DropZone) => {
        e.preventDefault();
        setDragOverZone(zone);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOverZone(null);
    };

    const handleDrop = (e: React.DragEvent, targetZone: DropZone) => {
        e.preventDefault();
        setDragOverZone(null);
        try {
            const data = JSON.parse(e.dataTransfer.getData('application/json'));
            const { field, from } = data;
            
            if (from === targetZone) return;

            const isNumeric = columnDetails[field]?.type === 'number';
            if (viewMode === 'chart' && targetZone === 'values' && !isNumeric) {
                // In chart mode, only allow numeric fields in the 'Values' area.
                return; 
            }

            setAnalysisConfig(prev => {
                const newConfig = JSON.parse(JSON.stringify(prev));

                // 1. Remove from original location if it's not from the main list
                if (from === 'rows') newConfig.rows = newConfig.rows.filter(f => f !== field);
                else if (from === 'columns') newConfig.columns = newConfig.columns.filter(f => f !== field);
                else if (from === 'values') newConfig.values = newConfig.values.filter(v => v.name !== field);

                // 2. Add to new location (preventing duplicates)
                if (targetZone === 'rows' && !newConfig.rows.includes(field)) newConfig.rows.push(field);
                else if (targetZone === 'columns' && !newConfig.columns.includes(field)) newConfig.columns.push(field);
                else if (targetZone === 'values' && !newConfig.values.some(v => v.name === field)) {
                    const isMetric = calculatedMetrics.some(m => m.name === field);
                    newConfig.values.push({ name: field, agg: isMetric ? 'metric' : 'sum' });
                }
                
                return newConfig;
            });
        } catch (error) {
            console.error("Error handling drop:", error);
        }
    };
    
    const uniqueColumnValues = useMemo(() => {
        if (!openFilterPopover || !processedQueryResult) return [];
        const values = new Set(processedQueryResult.data.map(row => String(row[openFilterPopover])));
        return Array.from(values).sort();
    }, [openFilterPopover, processedQueryResult]);
    
    const { dropZoneLabels } = useMemo(() => {
        const type = analysisConfig.chartType;
        let labels = {
            rows: 'Rows',
            columns: 'Columns',
            values: 'Values'
        };
        if (viewMode === 'chart') {
            if (type === 'pie' || type === 'doughnut') {
                labels = { rows: 'Slices', columns: 'Series', values: 'Values' };
            } else if (type === 'histogram') {
                labels = { rows: 'X-Axis', columns: 'Series', values: 'Field' };
            } else if (type === 'scatter' || type === 'bubble') {
                labels = { rows: 'X-Axis', columns: 'Series', values: 'Y-Axis & Size' };
            } else {
                 labels = { rows: 'X-Axis', columns: 'Series (Group By)', values: 'Y-Axis' };
            }
        }
        return { dropZoneLabels: labels };
    }, [viewMode, analysisConfig.chartType]);

    return (
        <aside
            style={!isMobile ? { width: `${width}px` } : {}}
            className={`
            bg-light-panel dark:bg-background-light flex flex-col h-full
            transition-transform duration-300 ease-in-out
            fixed top-0 right-0 w-full max-w-sm z-40
            md:relative md:max-w-none md:z-auto md:border-l md:border-light-border md:dark:border-border
            md:flex-shrink-0
            ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
        >
            {!isMobile && (
                 <div
                    onPointerDown={handlePointerDown}
                    className="absolute top-0 left-0 -ml-1 h-full w-2 cursor-col-resize group z-10"
                    aria-hidden="true"
                    role="separator"
                >
                    <div className="w-0.5 h-full bg-transparent group-hover:bg-secondary transition-colors duration-200 ml-1"></div>
                </div>
            )}
            <header className="flex items-center justify-between p-4 border-b border-light-border dark:border-border flex-shrink-0">
                <h2 className="text-xl font-bold">Analysis Fields</h2>
                <button 
                    onClick={onClose} 
                    className="p-1 rounded-full hover:bg-light-border dark:hover:bg-border transition-colors" 
                    title="Collapse panel"
                    aria-label="Collapse analysis panel"
                >
                    <ChevronRightIcon className="w-5 h-5" />
                </button>
            </header>
            
            <main className="flex-grow flex flex-col p-4 overflow-hidden">
                {viewMode === 'chart' && (
                     <div className="flex-shrink-0 border-b border-light-border dark:border-border pb-4 mb-4">
                        <div className="flex items-center gap-2 mb-2">
                            {Object.entries(chartCategories).map(([key, cat]) => (
                                <button key={key} onClick={() => setSelectedChartCategory(key as ChartCategory)}
                                title={cat.description}
                                className={`p-2 rounded-md ${selectedChartCategory === key ? 'bg-secondary text-white' : 'hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary'}`}>
                                    <cat.icon className="w-5 h-5" />
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-2 p-1 bg-light-background dark:bg-background-dark rounded-md">
                           {chartCategories[selectedChartCategory].types.map(chart => (
                               <button key={chart.type} onClick={() => setAnalysisConfig(prev => ({...prev, chartType: chart.type}))}
                               title={chart.description}
                               className={`flex-1 flex items-center justify-center gap-1.5 p-1.5 text-xs rounded ${analysisConfig.chartType === chart.type ? 'bg-light-panel dark:bg-card shadow-sm' : 'hover:bg-light-border dark:hover:bg-border'}`}>
                                   <chart.icon className="w-4 h-4" />
                                   {chart.label}
                               </button>
                           ))}
                        </div>
                    </div>
                )}


                <div className="flex-shrink-0 mb-4">
                    <input
                        type="text"
                        placeholder="Search fields..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                    />
                </div>

                <div className="flex-shrink-0 border border-light-border dark:border-border rounded-lg p-1 h-48 overflow-y-auto">
                    {filteredAllColumns.map(col => {
                         const isSelected = analysisConfig.rows.includes(col) || analysisConfig.columns.includes(col) || analysisConfig.values.some(v => v.name === col);
                         return (
                            <div 
                                key={col}
                                className="flex items-center gap-2 p-1.5 hover:bg-light-background dark:hover:bg-background-dark rounded"
                            >
                                <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleFieldToggle(col)}
                                    className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary cursor-pointer"
                                    aria-label={`Select field ${col}`}
                                />
                                <span 
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, col, 'list')}
                                    className="text-sm select-none cursor-grab flex-grow"
                                >
                                    {col}
                                </span>
                            </div>
                         )
                    })}
                </div>

                <div className="flex-grow mt-4 overflow-y-auto pr-2 -mr-2 space-y-3">
                    {/* --- Analysis Setup Section --- */}
                    <div className="space-y-3 p-2 bg-light-background dark:bg-background-dark rounded-lg">
                        <h3 className="text-sm font-semibold">Analysis Setup</h3>
                        {/* X-Axis / Rows Drop Zone */}
                        <div
                            onDrop={(e) => handleDrop(e, 'rows')}
                            onDragOver={handleDragOver}
                            onDragEnter={(e) => handleDragEnter(e, 'rows')}
                            onDragLeave={handleDragLeave}
                            className={`p-2 rounded-lg border-2 border-dashed transition-all duration-200 min-h-[4rem] ${dragOverZone === 'rows' ? 'bg-secondary/20 border-secondary scale-[1.02]' : 'border-light-border dark:border-border'}`}
                        >
                            <h4 className="text-xs font-semibold text-light-text-secondary dark:text-text-secondary mb-1 capitalize">{dropZoneLabels.rows}</h4>
                            <div className="space-y-1 min-h-[2rem]">
                             {analysisConfig.rows.length === 0 && dragOverZone !== 'rows' && <div className="text-xs text-center p-2 text-light-text-secondary dark:text-text-secondary">Drag a field here</div>}
                             {analysisConfig.rows.map(field => (
                                 <div key={field} draggable onDragStart={(e) => handleDragStart(e, field, 'rows')} className="flex items-center justify-between gap-1 px-2 py-1 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md text-sm cursor-grab">
                                     <span className="truncate">{field}</span>
                                     <button onClick={() => handleFieldToggle(field)} className="font-bold text-light-text-secondary dark:text-text-secondary hover:text-accent-red">×</button>
                                 </div>
                             ))}
                            </div>
                        </div>
                        {/* Group By / Columns Drop Zone */}
                         <div style={{ display: analysisConfig.chartType === 'histogram' ? 'none' : 'block' }}
                            onDrop={(e) => handleDrop(e, 'columns')}
                            onDragOver={handleDragOver}
                            onDragEnter={(e) => handleDragEnter(e, 'columns')}
                            onDragLeave={handleDragLeave}
                            className={`p-2 rounded-lg border-2 border-dashed transition-all duration-200 min-h-[4rem] ${dragOverZone === 'columns' ? 'bg-secondary/20 border-secondary scale-[1.02]' : 'border-light-border dark:border-border'}`}
                         >
                            <h4 className="text-xs font-semibold text-light-text-secondary dark:text-text-secondary mb-1 capitalize">{dropZoneLabels.columns}</h4>
                            <div className="space-y-1 min-h-[2rem]">
                             {analysisConfig.columns.length === 0 && dragOverZone !== 'columns' && <div className="text-xs text-center p-2 text-light-text-secondary dark:text-text-secondary">Drag a field here</div>}
                             {analysisConfig.columns.map(field => (
                                 <div key={field} draggable onDragStart={(e) => handleDragStart(e, field, 'columns')} className="flex items-center justify-between gap-1 px-2 py-1 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md text-sm cursor-grab">
                                     <span className="truncate">{field}</span>
                                     <button onClick={() => handleFieldToggle(field)} className="font-bold text-light-text-secondary dark:text-text-secondary hover:text-accent-red">×</button>
                                 </div>
                             ))}
                             </div>
                        </div>
                        {/* Values / Y-Axis Drop Zone */}
                         <div
                            onDrop={(e) => handleDrop(e, 'values')}
                            onDragOver={handleDragOver}
                            onDragEnter={(e) => handleDragEnter(e, 'values')}
                            onDragLeave={handleDragLeave}
                            className={`p-2 rounded-lg border-2 border-dashed transition-all duration-200 min-h-[4rem] ${dragOverZone === 'values' ? 'bg-secondary/20 border-secondary scale-[1.02]' : 'border-light-border dark:border-border'}`}
                         >
                            <h4 className="text-xs font-semibold text-light-text-secondary dark:text-text-secondary mb-1 capitalize">{dropZoneLabels.values}</h4>
                            <div className="space-y-1 min-h-[2rem]">
                             {analysisConfig.values.length === 0 && dragOverZone !== 'values' && <div className="text-xs text-center p-2 text-light-text-secondary dark:text-text-secondary">Drag a field here</div>}
                             {analysisConfig.values.map(field => {
                                 const isMetric = calculatedMetrics.some(m => m.name === field.name);
                                 return (
                                  <div key={field.name} draggable onDragStart={(e) => handleDragStart(e, field.name, 'values')} className="p-1.5 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md text-sm cursor-grab">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="truncate font-medium px-1">{field.name}</span>
                                        <button onClick={() => handleFieldToggle(field.name)} className="font-bold text-light-text-secondary dark:text-text-secondary hover:text-accent-red">×</button>
                                    </div>
                                    {!isMetric && (
                                     <select
                                        value={field.agg}
                                        onChange={(e) => handleUpdateValueAgg(field.name, e.target.value as AggregationType)}
                                        onClick={e => e.stopPropagation()}
                                        className="w-full mt-1 bg-light-background dark:bg-background-dark border-none rounded px-2 py-1 text-xs focus:ring-2 focus:ring-secondary focus:outline-none"
                                     >
                                        <option value="sum">Sum</option>
                                        <option value="average">Average</option>
                                        <option value="count">Count</option>
                                        <option value="min">Min</option>
                                        <option value="max">Max</option>
                                    </select>
                                    )}
                                </div>
                             )})}
                             </div>
                        </div>
                    </div>

                    {/* --- Filters Section --- */}
                    <div className="space-y-3 p-2 bg-light-background dark:bg-background-dark rounded-lg">
                         <h3 className="text-sm font-semibold">Filters</h3>
                         {analysisConfig.filters.map(field => (
                            <div key={field} className="flex items-center justify-between gap-1 px-2 py-1 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-md text-sm">
                                <span className="truncate">{field}</span>
                                <div className="flex items-center">
                                    <button onClick={(e) => handleFilterClick(e, field)} className="mr-1 text-light-text-secondary dark:text-text-secondary hover:text-secondary-light">
                                        <FilterIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleRemoveFilter(field)} className="font-bold text-light-text-secondary dark:text-text-secondary hover:text-accent-red">×</button>
                                </div>
                            </div>
                         ))}
                         <select
                            value=""
                            onChange={(e) => handleAddFilter(e.target.value)}
                            className="w-full bg-light-panel dark:bg-card border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                         >
                            <option value="" disabled>+ Add filter on...</option>
                            {allColumns.filter(c => !analysisConfig.filters.includes(c)).map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                         </select>
                    </div>

                    {viewMode === 'chart' && analysisConfig.chartType === 'histogram' && (
                        <div className="mt-4">
                            <label htmlFor="histogram-bins" className="block text-sm font-medium text-light-text-secondary dark:text-text-secondary mb-1">
                                Number of Bins ({analysisConfig.histogramBins})
                            </label>
                            <input
                                id="histogram-bins"
                                type="range"
                                min="2" max="50"
                                value={analysisConfig.histogramBins}
                                onChange={e => setAnalysisConfig(prev => ({...prev, histogramBins: Number(e.target.value)}))}
                                className="w-full h-2 bg-light-border dark:bg-border rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    )}
                </div>
            </main>
            {openFilterPopover && (
                <FilterPopover
                    anchorEl={popoverAnchorEl}
                    onClose={() => setOpenFilterPopover(null)}
                    column={openFilterPopover}
                    allValues={uniqueColumnValues}
                    selectedValues={analysisConfig.filterValues[openFilterPopover] ?? []}
                    onSelectionChange={(newValues) => {
                        setAnalysisConfig(prev => ({
                            ...prev,
                            filterValues: { ...prev.filterValues, [openFilterPopover]: newValues },
                        }));
                    }}
                />
            )}
        </aside>
    );
};

export default React.memo(ConfigPanel);