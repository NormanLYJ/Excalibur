

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchKdbData, getColumnDetails as getRawColumnDetails, checkKdbConnection } from './services/kdbService';
import { evaluateDax } from './services/daxService';
import type { Filter, QueryResult, ViewMode, SavedQuery, DataSet, Theme, ColumnDetails, CalculatedColumn, AnalysisConfig, ValueField, AggregationType, CalculatedMetric, FormatType, ConnectionDetails, ConnectionStatus } from './types';
import DataTable from './components/DataTable';
import PivotTable from './components/PivotTable';
import ChartBuilder from './components/ChartBuilder';
import LoadingSpinner from './components/LoadingSpinner';
import Navbar from './components/Navbar';
import ControlPanel from './components/ControlPanel';
import Menu from './components/Menu';
import CalculatedColumnModal from './components/CalculatedColumnModal';
import ConfigPanel from './components/ConfigPanel';
import { FilterIcon } from './components/Icons';

// --- LocalStorage Helper ---
const usePersistentState = <T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [state, setState] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (!item) return initialValue;
      
      const parsedItem = JSON.parse(item);

      // If the initial value is an array, we expect the parsed item to be an array.
      if (Array.isArray(initialValue)) {
          return Array.isArray(parsedItem) ? parsedItem : initialValue;
      }
      
      // If the initial value is an object (but not an array), merge them for migration.
      if (typeof initialValue === 'object' && initialValue !== null) {
          if (typeof parsedItem === 'object' && parsedItem !== null && !Array.isArray(parsedItem)) {
              return { ...initialValue, ...parsedItem };
          }
          // If parsedItem isn't an object, it's a corrupted state, so return initial.
          return initialValue;
      }
      
      // For primitives, if the parsed item is not null/undefined, use it. Otherwise, initial.
      return (parsedItem !== null && parsedItem !== undefined) ? parsedItem : initialValue;
      
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
// FIX: Added curly braces to the catch block to correctly scope the error variable and fix the syntax error.
    } catch (error) {
      console.error(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, state]);

  return [state, setState];
};

// --- Viewport Hook ---
const useViewport = () => {
  const [viewport, setViewport] = useState({
    isMobile: window.innerWidth <= 768,
    isPortrait: window.matchMedia("(orientation: portrait)").matches,
  });

  useEffect(() => {
    const checkViewport = () => {
      setViewport({
        isMobile: window.innerWidth <= 768,
        isPortrait: window.matchMedia("(orientation: portrait)").matches,
      });
    };

    const handleOrientationChange = () => setTimeout(checkViewport, 200);

    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', handleOrientationChange);

    checkViewport();

    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  return viewport;
};


const exportToCsv = (filename: string, rows: Record<string, any>[]) => {
  if (!rows || rows.length === 0) {
    return;
  }
  const separator = ',';
  const keys = Object.keys(rows[0]);
  const csvContent =
    keys.join(separator) +
    '\n' +
    rows.map(row => {
      return keys.map(k => {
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

// --- Custom Hook for Data Analysis ---
const useAnalysisData = (
  queryResult: QueryResult | null,
  calculatedColumns: CalculatedColumn[],
  calculatedMetrics: CalculatedMetric[],
  analysisConfig: AnalysisConfig,
  chartSelection: { key: string; value: string | number } | null
) => {
  const { filters, filterValues, rows, columns, values, chartType, histogramBins, sortBy, sortDirection } = analysisConfig;

  const processedQueryResult = useMemo<QueryResult | null>(() => {
    if (!queryResult) return null;

    if (calculatedColumns.length === 0) {
      return queryResult;
    }

    const newData = queryResult.data.map(row => {
      const newRow = { ...row };
      for (const col of calculatedColumns) {
        newRow[col.name] = evaluateDax(col.expression, row, queryResult.data);
      }
      return newRow;
    });
    return { ...queryResult, data: newData };
  }, [queryResult, calculatedColumns]);

  const filteredDataForAnalysis = useMemo(() => {
    if (!processedQueryResult?.data) return [];
    if (filters.length === 0) return processedQueryResult.data;

    return processedQueryResult.data.filter(row => {
        return filters.every(filterCol => {
            const allowedValues = filterValues[filterCol];
            if (allowedValues === undefined) return true;
            if (allowedValues.length === 0) return false;
            const rowValue = String(row[filterCol]);
            return allowedValues.includes(rowValue);
        });
    });
  }, [processedQueryResult, filters, filterValues]);

  const displayedData = useMemo(() => {
    if (!filteredDataForAnalysis) return [];
    if (!chartSelection) return filteredDataForAnalysis;
    
    return filteredDataForAnalysis.filter(
      row => String(row[chartSelection.key]) === String(chartSelection.value)
    );
  }, [filteredDataForAnalysis, chartSelection]);

  const pivotData = useMemo(() => {
    if (!filteredDataForAnalysis || filteredDataForAnalysis.length === 0) return null;
    if ((!rows.length) || !values.length) return null;

    const rowDimensions = rows;
    const colDimensions = columns;
    const valueFields = values;

    const colHeaders = new Set<string>();
    if (colDimensions.length > 0) {
        filteredDataForAnalysis.forEach(row => {
            const colKey = colDimensions.map(c => row[c]).join('|');
            colHeaders.add(colKey);
        });
    }
    const sortedColHeaders = Array.from(colHeaders).sort();

    const root = { children: new Map(), leafRows: [] };
    filteredDataForAnalysis.forEach(row => {
        let currentNode = root;
        rowDimensions.forEach(dim => {
            const key = row[dim];
            if (!currentNode.children.has(key)) {
                currentNode.children.set(key, { children: new Map(), leafRows: [] });
            }
            currentNode = currentNode.children.get(key);
        });
        currentNode.leafRows.push(row);
    });

    const aggregate = (rows: any[], valueField: ValueField) => {
        const metric = calculatedMetrics.find(m => m.name === valueField.name);
        if (metric) {
            return evaluateDax(metric.expression, rows.length > 0 ? rows[0] : {}, rows);
        }

        const numericValues = rows.map(r => Number(r[valueField.name])).filter(v => !isNaN(v));
        if (numericValues.length === 0) return null;
        switch (valueField.agg) {
            case 'sum': return numericValues.reduce((s, v) => s + v, 0);
            case 'average': return numericValues.reduce((s, v) => s + v, 0) / numericValues.length;
            case 'count': return numericValues.length;
            case 'min': return Math.min(...numericValues);
            case 'max': return Math.max(...numericValues);
            default: return null;
        }
    };

    const calculateTotals = (node: any) => {
        if (node.children.size > 0) {
            node.leafRows = [];
            for (const child of node.children.values()) {
                calculateTotals(child);
                node.leafRows.push(...child.leafRows);
            }
        }
        node.aggregates = {};
        valueFields.forEach(vf => {
            const isMetric = calculatedMetrics.some(m => m.name === vf.name);
            const headerName = isMetric ? vf.name : `${vf.agg}(${vf.name})`;
            if (colDimensions.length > 0) {
                sortedColHeaders.forEach(colHeader => {
                    const filteredRows = node.leafRows.filter((row: any) => colDimensions.map(c => row[c]).join('|') === colHeader);
                    const key = `${headerName}|${colHeader}`;
                    node.aggregates[key] = aggregate(filteredRows, vf);
                });
                 const subtotalKey = `${headerName}|SUBTOTAL`;
                 node.aggregates[subtotalKey] = aggregate(node.leafRows, vf);
            } else {
                 const key = headerName;
                 node.aggregates[key] = aggregate(node.leafRows, vf);
            }
        });
    };
    
    calculateTotals(root);

    const flattened: any[] = [];
    const flatten = (node: any, level: number, path: any[]) => {
        if (level >= 0) {
            const key = path.join('|');
            flattened.push({
                key,
                level,
                isGroup: node.children.size > 0,
                rowKeyValues: path,
                values: node.aggregates,
            });
        }
        if (node.children.size > 0) {
            const sortedChildren = Array.from(node.children.keys()).sort();
            sortedChildren.forEach(key => {
                flatten(node.children.get(key), level + 1, [...path, key]);
            });
        }
    };

    flatten(root, -1, []);

    const finalColHeaders: string[] = [];
    
    valueFields.forEach(vf => {
        const isMetric = calculatedMetrics.some(m => m.name === vf.name);
        const headerName = isMetric ? vf.name : `${vf.agg}(${vf.name})`;
        if (colDimensions.length > 0) {
             sortedColHeaders.forEach(ch => finalColHeaders.push(`${headerName}|${ch}`));
             finalColHeaders.push(`${headerName}|SUBTOTAL`);
        } else {
            finalColHeaders.push(headerName);
        }
    });

    return { headers: finalColHeaders, data: flattened, rowDimensions };
  }, [filteredDataForAnalysis, rows, columns, values, calculatedMetrics]);

  const chartData = useMemo(() => {
    if (!filteredDataForAnalysis || filteredDataForAnalysis.length === 0) return [];
    
    const data = filteredDataForAnalysis;
    const xAxisFields = rows;
    const groupByFields = columns;
    const yAxisFields = values;

    const getCompositeKey = (row: Record<string, any>, fields: string[]) => fields.map(f => row[f]).join(' | ');

    const aggregate = (numericValues: number[], agg: AggregationType, fieldName: string, rowsInGroup: any[]) => {
        const metric = calculatedMetrics.find(m => m.name === fieldName);
        if (metric) {
            const result = evaluateDax(metric.expression, rowsInGroup.length > 0 ? rowsInGroup[0] : {}, rowsInGroup);
            return typeof result === 'number' ? result : 0;
        }

        if (numericValues.length === 0) return 0;
        switch (agg) {
            case 'sum': return numericValues.reduce((s, v) => s + v, 0);
            case 'average': return numericValues.reduce((s, v) => s + v, 0) / numericValues.length;
            case 'count': return numericValues.length;
            case 'min': return Math.min(...numericValues);
            case 'max': return Math.max(...numericValues);
            default: return 0;
        }
    };
    
    if (chartType === 'histogram') {
        if (!yAxisFields.length) return [];
        const valueField = yAxisFields[0].name;
        const numericValues = data.map(d => Number(d[valueField])).filter(v => !isNaN(v));
        if (numericValues.length === 0) return [];

        const min = Math.min(...numericValues);
        const max = Math.max(...numericValues);
        if (min === max) return [{ range: String(min), count: numericValues.length }];

        const binSize = (max - min) / histogramBins;
        const bins = Array.from({ length: histogramBins }, () => 0);

        for (const value of numericValues) {
            let binIndex = Math.floor((value - min) / binSize);
            if (binIndex === histogramBins) binIndex--;
            bins[binIndex]++;
        }

        return bins.map((count, i) => ({
            range: `${(min + i * binSize).toFixed(2)} - ${(min + (i + 1) * binSize).toFixed(2)}`,
            count
        }));
    }

    if (chartType === 'pie' || chartType === 'doughnut') {
        if (!xAxisFields.length || !yAxisFields.length) return [];
        const valueField = yAxisFields[0];
        
        const intermediate = new Map<string, number[]>();
        const intermediateRows = new Map<string, any[]>();
        data.forEach(row => {
            const key = getCompositeKey(row, xAxisFields);
            if (!intermediate.has(key)) {
                intermediate.set(key, []);
                intermediateRows.set(key, []);
            }
            intermediate.get(key)!.push(Number(row[valueField.name]) || 0);
            intermediateRows.get(key)!.push(row);
        });
        
        return Array.from(intermediate.entries()).map(([name, numericValues]) => ({
            name,
            value: aggregate(numericValues, valueField.agg, valueField.name, intermediateRows.get(name)!)
        }));
    }

    if (!xAxisFields.length || !yAxisFields.length) return [];
    const xAxisKey = xAxisFields.join(' | ');

    if (chartType === 'scatter' || chartType === 'bubble') {
        const xField = xAxisFields[0];
        const yField = yAxisFields[0].name;
        const sizeField = chartType === 'bubble' && yAxisFields.length > 1 ? yAxisFields[1].name : null;

        return data.map(d => {
            const row: any = { ...d };
            row[xField] = Number(d[xField]);
            row[yField] = Number(d[yField]);
            if (sizeField) row[sizeField] = Number(d[sizeField]);
            return row;
        }).filter(d => {
            const baseCondition = !isNaN(d[xField]) && !isNaN(d[yField]);
            return sizeField ? baseCondition && !isNaN(d[sizeField]) : baseCondition;
        });
    }

    const intermediateDataMap = new Map<string, Record<string, number[]>>();
    const intermediateRowsMap = new Map<string, Record<string, any[]>>();
    data.forEach(row => {
        const xKey = getCompositeKey(row, xAxisFields);
        if (!intermediateDataMap.has(xKey)) {
            intermediateDataMap.set(xKey, {});
            intermediateRowsMap.set(xKey, {});
        }
        const xEntry = intermediateDataMap.get(xKey)!;
        const xRowsEntry = intermediateRowsMap.get(xKey)!;

        yAxisFields.forEach(valueField => {
            const seriesKey = groupByFields.length > 0
                ? `${valueField.name} (${getCompositeKey(row, groupByFields)})`
                : valueField.name;
            
            if (!xEntry[seriesKey]) {
                xEntry[seriesKey] = [];
                xRowsEntry[seriesKey] = [];
            }
            xEntry[seriesKey].push(Number(row[valueField.name]) || 0);
            xRowsEntry[seriesKey].push(row);
        });
    });

    let finalData: any[] = [];
    intermediateDataMap.forEach((series, xKey) => {
        const finalEntry: any = { [xAxisKey]: xKey };
        const rowsForXKey = intermediateRowsMap.get(xKey)!;
        for (const seriesKey in series) {
            const valueFieldName = seriesKey.substring(0, seriesKey.lastIndexOf(' (')).trim() || seriesKey;
            const valueField = yAxisFields.find(v => v.name === valueFieldName);
            if (valueField) {
                finalEntry[seriesKey] = aggregate(series[seriesKey], valueField.agg, valueField.name, rowsForXKey[seriesKey]);
            }
        }
        finalData.push(finalEntry);
    });

    if (chartType.includes('normalized')) {
        finalData.forEach(row => {
            const total = Object.keys(row).reduce((acc, key) => key !== xAxisKey ? acc + row[key] : acc, 0);
            if (total === 0) return;
            Object.keys(row).forEach(key => {
                if (key !== xAxisKey) row[key] = (row[key] / total) * 100;
            });
        });
    }

    if (sortBy && sortDirection && finalData.length > 0) {
      if (Object.keys(finalData[0]).includes(sortBy)) {
        finalData.sort((a, b) => {
            const valA = a[sortBy];
            const valB = b[sortBy];
            if (valA == null) return 1; if (valB == null) return -1;
            const direction = sortDirection === 'asc' ? 1 : -1;
            if (typeof valA === 'number' && typeof valB === 'number') {
                return (valA - valB) * direction;
            }
            return String(valA).localeCompare(String(valB)) * direction;
        });
      }
    }
  
    return finalData;
  }, [filteredDataForAnalysis, chartType, rows, columns, values, histogramBins, sortBy, sortDirection, calculatedMetrics]);

  return { processedQueryResult, displayedData, pivotData, chartData };
};

// --- Helper to create default filters ---
const createDefaultFilters = (dataset: DataSet): Filter[] => {
    const timeFilter: Filter = {
        id: Date.now(),
        column: 'time',
        operator: 'between',
        value: {
            start: '2023-11-20T09:00',
            end: '2023-11-21T09:00'
        }
    };
    return [timeFilter];
};

const App: React.FC = () => {
  const [activeDataset, setActiveDataset] = usePersistentState<DataSet>('kdb_activeDataset', 'transactions');
  const [filters, setFilters] = usePersistentState<Filter[]>('kdb_filters', createDefaultFilters(activeDataset));
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = usePersistentState<ViewMode>('kdb_viewMode', 'table');
  const [savedQueries, setSavedQueries] = usePersistentState<SavedQuery[]>('kdb_savedQueries', []);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isControlPanelOpen, setIsControlPanelOpen] = usePersistentState<boolean>('kdb_controlPanelOpen', true);
  const [isConfigPanelOpen, setIsConfigPanelOpen] = usePersistentState<boolean>('kdb_configPanelOpen', true);
  const [configPanelWidth, setConfigPanelWidth] = usePersistentState<number>('kdb_configPanelWidth', 320);
  const [controlPanelWidth, setControlPanelWidth] = usePersistentState<number>('kdb_controlPanelWidth', 384);
  const [expandedPivotRows, setExpandedPivotRows] = useState<Set<string>>(new Set());
  const [chartSelection, setChartSelection] = useState<{ key: string; value: string | number } | null>(null);
  
  const [calculatedColumnsByDataset, setCalculatedColumnsByDataset] = usePersistentState<Record<DataSet, CalculatedColumn[]>>('kdb_calculatedColumns', {
    transactions: [
      { id: 1, name: 'Netted Volume', expression: 'if([side]="sell",-1*[size],[size])', format: 'number' },
      { id: 2, name: 'Hour', expression: 'HOUR([time])', format: 'number' },
      { id: 3, name: 'Minute', expression: 'MINUTE([time])', format: 'number' }
    ],
    rfq_orders: [
      { id: 1, name: 'Hour', expression: 'HOUR([time])', format: 'number' },
      { id: 2, name: 'Minute', expression: 'MINUTE([time])', format: 'number' }
    ]
  });
  const [calculatedMetricsByDataset, setCalculatedMetricsByDataset] = usePersistentState<Record<DataSet, CalculatedMetric[]>>('kdb_calculatedMetrics', {
    transactions: [],
    rfq_orders: [
      { id: 1, name: 'Hit Rate', expression: 'var allReq = CALCULATE(sum([size]))\nvar hitReq = CALCULATE(sum([size]),[status]="filled")\nreturn\nhitReq / allReq', format: 'percentage' },
      { id: 2, name: 'Request Count', expression: 'COUNT([orderId])' }
    ]
  });

  const [editingItem, setEditingItem] = useState<{ type: 'column' | 'metric', item: CalculatedColumn | CalculatedMetric | null } | null>(null);
  
  const calculatedColumns = useMemo(() => calculatedColumnsByDataset[activeDataset] || [], [calculatedColumnsByDataset, activeDataset]);
  const calculatedMetrics = useMemo(() => calculatedMetricsByDataset[activeDataset] || [], [calculatedMetricsByDataset, activeDataset]);

  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('kdb_theme');
    return (savedTheme === 'light' || savedTheme === 'dark') ? savedTheme : 'dark';
  });

  const [analysisConfig, setAnalysisConfig] = usePersistentState<AnalysisConfig>('kdb_analysisConfig', {
    rows: [],
    columns: [],
    values: [],
    filters: [],
    filterValues: {},
    chartType: 'bar',
    histogramBins: 10,
    trendline: false,
    sortBy: undefined,
    sortDirection: 'asc',
    chartTitle: '',
    showDataLabels: false,
    dataLabelPosition: 'top',
  });
  
  const [connectionDetails, setConnectionDetails] = usePersistentState<ConnectionDetails>('kdb_connectionDetails', {
    host: 'localhost',
    port: '8000',
    username: 'user',
    password: '',
  });
  const [connectionStatus, setConnectionStatus] = usePersistentState<ConnectionStatus>('kdb_connectionStatus', 'disconnected');

  const {
    processedQueryResult,
    displayedData,
    pivotData,
    chartData,
  } = useAnalysisData(queryResult, calculatedColumns, calculatedMetrics, analysisConfig, chartSelection);

  const { isMobile, isPortrait } = useViewport();

  useEffect(() => {
    if (isMobile && isPortrait) {
      if (viewMode !== 'table') {
        setViewMode('table');
      }
    }
  }, [isMobile, isPortrait, viewMode, setViewMode]);

  useEffect(() => {
    if (isMobile && !isPortrait) {
      setIsControlPanelOpen(false);
      setIsConfigPanelOpen(false);
    }
  }, [isMobile, isPortrait, setIsControlPanelOpen, setIsConfigPanelOpen]);

  const columnDetails: Record<string, ColumnDetails> = useMemo(() => {
    const rawDetails = getRawColumnDetails(activeDataset);
    calculatedColumns.forEach(col => {
      const colNameLower = col.name.toLowerCase();
      if (colNameLower === 'hour') {
        rawDetails[col.name] = {
            type: 'string',
            format: 'number',
            uniqueValues: Array.from({ length: 24 }, (_, i) => String(i))
        };
      } else if (colNameLower === 'minute') {
         rawDetails[col.name] = {
            type: 'string',
            format: 'number',
            uniqueValues: Array.from({ length: 60 }, (_, i) => String(i))
        };
      } else {
        rawDetails[col.name] = { type: 'number', format: col.format || 'number' };
      }
    });
    calculatedMetrics.forEach(metric => {
        rawDetails[metric.name] = { type: 'number', format: metric.format || 'number' };
    });
    return rawDetails;
  }, [activeDataset, calculatedColumns, calculatedMetrics]);

  const availableColumns = useMemo(() => Object.keys(columnDetails), [columnDetails]);
  
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('kdb_theme', theme);
  }, [theme]);

  const handleConnect = useCallback(async () => {
    setConnectionStatus('connecting');
    setError(null);
    console.log('Attempting to connect with:', connectionDetails);
    try {
        await checkKdbConnection(connectionDetails);
        setConnectionStatus('connected');
    } catch (e) {
        setConnectionStatus('error');
        setError(e instanceof Error ? `Connection Failed: ${e.message}` : 'An unknown connection error occurred.');
    }
  }, [connectionDetails]);

  const handleDisconnect = useCallback(() => {
    console.log('Disconnecting from KDB+ server.');
    setConnectionStatus('disconnected');
  }, []);

  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setQueryResult(null);
    setChartSelection(null);
    setExpandedPivotRows(new Set());
    try {
      const result = await fetchKdbData(filters, activeDataset, calculatedColumns, connectionDetails, connectionStatus);
      setQueryResult(result);
      
      const baseColumns = result.data.length > 0 ? Object.keys(result.data[0]) : [];
      const allColumns = [...baseColumns, ...calculatedColumns.map(c => c.name)];
      
      setAnalysisConfig(prev => {
        const newConfig = { ...prev };
        let hasChanged = false;

        const updatedRows = prev.rows.filter(c => allColumns.includes(c));
        if (updatedRows.length !== prev.rows.length) { newConfig.rows = updatedRows; hasChanged = true; }

        const updatedColumns = prev.columns.filter(c => allColumns.includes(c));
        if (updatedColumns.length !== prev.columns.length) { newConfig.columns = updatedColumns; hasChanged = true; }

        const updatedValues = prev.values.filter(v => allColumns.includes(v.name));
        if (updatedValues.length !== prev.values.length) { newConfig.values = updatedValues; hasChanged = true; }
        
        const updatedFilters = prev.filters.filter(c => allColumns.includes(c));
        if (updatedFilters.length !== prev.filters.length) {
          newConfig.filters = updatedFilters;
          const newFilterValues = { ...prev.filterValues };
          Object.keys(newFilterValues).forEach(key => {
            if (!updatedFilters.includes(key)) { delete newFilterValues[key]; }
          });
          newConfig.filterValues = newFilterValues;
          hasChanged = true;
        }

        if (prev.sortBy && !allColumns.includes(prev.sortBy)) {
            newConfig.sortBy = undefined;
            newConfig.sortDirection = undefined;
            hasChanged = true;
        }

        return hasChanged ? newConfig : prev;
      });

    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [filters, activeDataset, calculatedColumns, setAnalysisConfig, connectionDetails, connectionStatus]);

  const handleExportPivotData = useCallback(() => {
    if (!pivotData) {
      alert("No data available to export for the current view.");
      return;
    }
    const { headers, data, rowDimensions } = pivotData;
    const dataToExport = data.map(row => {
        const rowObject: Record<string, any> = {};
        rowDimensions.forEach((header, index) => {
            rowObject[header] = row.rowKeyValues[index] ?? '';
        });
        headers.forEach(header => {
            rowObject[header.replace('|', '_')] = row.values[header] ?? '';
        });
        return rowObject;
    });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    exportToCsv(`pivot_export_${timestamp}.csv`, dataToExport);
  }, [pivotData]);

  const saveQuery = useCallback((name: string) => {
    const newQuery: SavedQuery = {
      id: Date.now(),
      name,
      filters,
      viewMode,
      analysisConfig,
      dataset: activeDataset,
      calculatedColumns,
      calculatedMetrics,
    };
    setSavedQueries(prev => [...prev, newQuery]);
  }, [activeDataset, analysisConfig, filters, viewMode, calculatedColumns, calculatedMetrics, setSavedQueries]);

  const loadQuery = useCallback((query: SavedQuery) => {
    if (window.confirm('Do you want to run this query and view the results?')) {
      let configToLoad = query.analysisConfig;
      const values = configToLoad.values as any;
      if (values && values.length > 0 && (typeof values[0] === 'string' || typeof values[0] === 'number')) {
        configToLoad = { ...configToLoad, values: (values as (string | number)[]).map((name) => ({ name: String(name), agg: 'sum' })) };
      }
      
      setFilters(query.filters);
      setViewMode(query.viewMode);
      setAnalysisConfig(configToLoad);
      setActiveDataset(query.dataset);
      
      setCalculatedColumnsByDataset(prev => ({
        ...prev,
        [query.dataset]: query.calculatedColumns || []
      }));
      setCalculatedMetricsByDataset(prev => ({
        ...prev,
        [query.dataset]: query.calculatedMetrics || []
      }));
      
      setQueryResult(null);
      setChartSelection(null);
      setError(null);
      setIsMenuOpen(false);
      setExpandedPivotRows(new Set());

      const runLoadedQuery = async () => {
        setIsLoading(true);
        try {
          const result = await fetchKdbData(query.filters, query.dataset, query.calculatedColumns || [], connectionDetails, connectionStatus);
          setQueryResult(result);
        } catch (e) {
          setError(e instanceof Error ? e.message : 'An unknown error occurred.');
          console.error(e);
        } finally {
          setIsLoading(false);
        }
      };
      runLoadedQuery();
    }
  }, [setFilters, setViewMode, setAnalysisConfig, setActiveDataset, setCalculatedColumnsByDataset, setCalculatedMetricsByDataset, connectionDetails, connectionStatus]);

  const deleteQuery = useCallback((id: number) => {
    setSavedQueries(prev => prev.filter(q => q.id !== id));
  }, [setSavedQueries]);

  const updateQueryName = useCallback((id: number, name: string) => {
    if (!name.trim()) return;
    setSavedQueries(prev => prev.map(q =>
      q.id === id ? { ...q, name: name.trim() } : q
    ));
  }, [setSavedQueries]);

  const handleDatasetChange = useCallback((dataset: DataSet) => {
    setActiveDataset(dataset);
    setQueryResult(null);
    setError(null);
    setChartSelection(null);
    setFilters(createDefaultFilters(dataset));
  }, [setActiveDataset, setFilters]);

  const handleChartSelection = useCallback((selection: { key: string; value: string | number } | null) => {
    if (selection === null) {
      setChartSelection(null);
      return;
    }

    if (chartSelection?.key === selection.key && String(chartSelection?.value) === String(selection.value)) {
        setChartSelection(null);
    } else {
        setChartSelection(selection);
    }
  }, [chartSelection]);
  
  const handleSaveCalculatedItem = useCallback((itemData: { name: string; expression: string; format: FormatType }) => {
    if (!editingItem) return;
    const { type, item } = editingItem;

    const updater = (prev: Record<DataSet, any[]>) => {
      const currentItems = prev[activeDataset] || [];
      const newItems = item
        ? currentItems.map(i => i.id === item.id ? { ...i, ...itemData } : i)
        : [...currentItems, { ...itemData, id: Date.now() }];
      return { ...prev, [activeDataset]: newItems };
    };

    if (type === 'column') {
      setCalculatedColumnsByDataset(updater);
    } else {
      setCalculatedMetricsByDataset(updater);
    }

    setEditingItem(null);
  }, [editingItem, setCalculatedColumnsByDataset, setCalculatedMetricsByDataset, activeDataset]);

  const openEditItemModal = useCallback((type: 'column' | 'metric', item: CalculatedColumn | CalculatedMetric) => {
    setEditingItem({ type, item });
  }, []);

  const openAddItemModal = useCallback((type: 'column' | 'metric') => {
    setEditingItem({ type, item: null });
  }, []);

  const handleDeleteCalculatedColumn = useCallback((id: number) => {
    setCalculatedColumnsByDataset(prev => ({
      ...prev,
      [activeDataset]: (prev[activeDataset] || []).filter(c => c.id !== id),
    }));
  }, [setCalculatedColumnsByDataset, activeDataset]);

  const handleDeleteCalculatedMetric = useCallback((id: number) => {
    setCalculatedMetricsByDataset(prev => ({
      ...prev,
      [activeDataset]: (prev[activeDataset] || []).filter(m => m.id !== id),
    }));
  }, [setCalculatedMetricsByDataset, activeDataset]);
  
  const handleDownloadPrd = useCallback(() => {
    const prdContent = `
# Product Requirements Document: Excalibur - The KDB+ Data Explorer

**Version:** 1.0
**Date:** October 26, 2023
**Author:** AI Senior Frontend Engineer

## 1. Summary

### 1.1. Product Vision & Goal
Excalibur is an advanced, web-based data exploration and visualization tool designed to interact with KDB+ databases. Its primary goal is to empower business analysts, data scientists, and developers to query, analyze, and derive insights from complex, high-volume time-series data without needing to write \`q\` code. It provides a rich, interactive graphical user interface (GUI) that bridges the gap between the powerful KDB+ backend and the need for rapid, intuitive data analysis.

### 1.2. Target Audience
*   **Business & Financial Analysts:** Need to perform ad-hoc analysis, generate reports, and visualize market trends from trade or order data.
*   **Data Scientists & Quants:** Require a tool for initial data exploration, hypothesis testing, and feature engineering before building complex models.
*   **Developers & Support Engineers:** Need to quickly inspect data, validate queries, and debug issues within KDB+ tables.

### 1.3. Key Features Overview
*   **Visual Query Builder:** An intuitive interface to filter data without writing code.
*   **Multi-Mode Analysis:** Seamlessly switch between a detailed **Data Table**, a powerful **Pivot Table**, and a highly configurable **Chart Builder**.
*   **Dynamic Calculated Fields:** On-the-fly creation of new columns and aggregate metrics using a safe, DAX-like expression language.
*   **Workspace Persistence:** Ability to save, load, and manage different analysis configurations and views.
*   **Data Export:** Export data from any view to CSV for reporting or use in other tools.
*   **Modern UI/UX:** A responsive, themeable (light/dark) interface that is both powerful and easy to use.

---

## 2. Functional Requirements

**FR-1: Data Connectivity & Management**
*   **FR-1.1 Connection Configuration:** The user must be able to specify and manage connection details for a KDB+ server, including host, port, username, and password.
*   **FR-1.2 Connection Status:** The UI must clearly display the current connection status (e.g., Connected, Disconnected, Connecting, Error).
*   **FR-1.3 Dataset Switching:** The user must be able to switch between pre-configured datasets (e.g., "Transactions", "RFQ Orders"). Changing datasets will reset filters to a relevant default state.
*   **FR-1.4 Mock Data Mode:** The application must function in an offline mode using built-in mock data, allowing for feature demonstration and development without a live KDB+ connection.

**FR-2: Querying & Filtering**
*   **FR-2.1 Visual Filter Builder:** The user can dynamically add, modify, and remove filters. Each filter consists of a column, an operator, and a value.
*   **FR-2.2 Context-Aware Operators & Inputs:** The system shall provide appropriate filter operators (\`=\`, \`>\`, \`between\`, etc.) and input types (text field, dropdown, date-time picker) based on the selected column's data type.
*   **FR-2.3 Data Generation:** A "Generate" button executes the query defined by the filters against the selected dataset. This serves as the primary action to refresh all data views.
*   **FR-2.4 Query Display:** The application will display the underlying KDB+/\`q\` query string generated from the active filters, with an option for the user to copy it.

**FR-3: Data Visualization Views**
*   **FR-3.1 View Modes:** The application provides three distinct views for data analysis: Table, Pivot, and Chart.
*   **FR-3.2 Table View:**
    *   **FR-3.2.1 Data Grid:** Displays query results in a paginated grid for handling large datasets.
    *   **FR-3.2.2 Interactivity:** Users can perform client-side sorting on any column (ascending/descending) and apply text-based filters to each column for quick refinement.
    *   **FR-3.2.3 Customization:** Users can resize column widths for better readability.
*   **FR-3.3 Pivot Table View:**
    *   **FR-3.3.1 Configuration:** Users can build a pivot table by assigning data fields to "Rows", "Columns", and "Values" buckets via a drag-and-drop or checkbox interface.
    *   **FR-3.3.2 Aggregation:** Value fields support multiple aggregation functions (Sum, Average, Count, Min, Max) and can also render pre-defined Calculated Metrics.
    *   **FR-3.3.3 Interactivity:** Row groups are expandable and collapsible. The entire pivot table is sortable and filterable.
*   **FR-3.4 Chart View:**
    *   **FR-3.4.1 Configuration:** Users can build charts by assigning fields to "X-Axis", "Series (Group By)", and "Y-Axis" roles.
    *   **FR-3.4.2 Chart Library:** A comprehensive set of chart types is supported:
        *   **Vertical:** Clustered, Stacked, and 100% Stacked Column charts.
        *   **Horizontal:** Clustered, Stacked, and 100% Stacked Bar charts.
        *   **Trend:** Line, Area, Stacked Area, and 100% Stacked Area charts.
        *   **Proportion:** Pie and Doughnut charts.
        *   **Distribution:** Scatter, Bubble, and Histogram charts.
    *   **FR-3.4.3 Interactivity:** Charts are interactive with tooltips on hover. Clicking a data series filters the main dataset and updates the Table View, enabling cross-view analysis.
    *   **FR-3.4.4 Formatting:** Users can set a chart title, toggle data labels, and define sort order directly from the UI.

**FR-4: Calculated Fields Engine (DAX-like)**
*   **FR-4.1 Field Types:** Users can create two types of custom calculations:
    1.  **Calculated Columns:** Expressions evaluated for each row (e.g., \`if([side]="sell",-1*[size],[size])\`).
    2.  **Calculated Metrics:** Aggregate expressions evaluated over the entire dataset or filtered context (e.g., \`CALCULATE(sum([size]),[status]="filled") / CALCULATE(sum([size]))\`).
*   **FR-4.2 Expression Editor:** A modal provides a dedicated editor for creating and modifying expressions with features like:
    *   Name and output format (Number, Currency, Percentage) definition.
    *   Intellisense for column names (\`[column]\`) and built-in functions (\`SUM\`, \`DATEDIFF\`, etc.).
    *   Support for variables (\`VAR...RETURN\`), conditional logic (\`IF\`), and context modification (\`CALCULATE\`).
*   **FR-4.3 Live Testing:** The editor allows users to test their expression against the first row of the current dataset to validate syntax and logic before saving.
*   **FR-4.4 Integration:** Once created, calculated fields are available for use across all views just like native columns.

**FR-5: State Management & Persistence**
*   **FR-5.1 Saved Queries:** Users can save the entire application state (filters, view mode, dataset, pivot/chart config, calculated fields) as a named query.
*   **FR-5.2 Workspace Management:** Users can load, rename, and delete their saved queries from a central menu.
*   **FR-5.3 Session Persistence:** Key UI states (like panel sizes, theme, and the last-used filter configuration) are automatically saved to local storage to provide a consistent experience across sessions.

**FR-6: Data Export**
*   **FR-6.1 CSV Export:** Users can export the data displayed in the Table, Pivot Table, and Chart views to a CSV file.
*   **FR-6.2 Image Export:** Users can copy the current chart visualization to the clipboard as a PNG image.

---

## 3. Non-Functional Requirements

**NFR-1: Usability & User Experience**
*   **NFR-1.1 Responsiveness:** The application layout must be fully responsive, providing an optimized experience on desktop, tablet, and mobile devices (in both portrait and landscape orientations).
*   **NFR-1.2 Theming:** The application must support both a light and a dark theme, with the user's preference being persisted.
*   **NFR-1.3 Feedback:** The application must provide clear visual feedback for all user actions, including loading states, hover effects, and error notifications.
*   **NFR-1.4 Accessibility:** The application should follow ARIA best practices to ensure it is usable for users with disabilities.

**NFR-2: Performance**
*   **NFR-2.1 UI Performance:** The user interface must remain fluid and responsive, even when working with large datasets. Component rendering should be optimized to prevent lag.
*   **NFR-2.2 Data Handling:** Large data grids must be paginated to ensure fast rendering and smooth scrolling.
*   **NFR-2.3 Calculation Speed:** The DAX expression engine must be efficient to handle on-the-fly calculations without noticeable delay.

**NFR-3: Security**
*   **NFR-3.1 Expression Safety:** The DAX expression evaluator must be implemented securely to prevent arbitrary code execution (i.e., it must not use \`eval()\` or \`new Function()\`).

**NFR-4: Compatibility**
*   **NFR-4.1 Browser Support:** The application must function correctly on the latest versions of modern web browsers, including Google Chrome, Mozilla Firefox, Safari, and Microsoft Edge.
`.trim();

    const blob = new Blob([prdContent], { type: 'text/markdown;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', 'Excalibur_PRD.md');
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  }, []);

  const clearChartSelection = useCallback(() => setChartSelection(null), []);
  const toggleControlPanel = useCallback(() => setIsControlPanelOpen(p => !p), [setIsControlPanelOpen]);
  const toggleConfigPanel = useCallback(() => setIsConfigPanelOpen(p => !p), [setIsConfigPanelOpen]);
  const closeControlPanel = useCallback(() => setIsControlPanelOpen(false), [setIsControlPanelOpen]);
  const openMenu = useCallback(() => setIsMenuOpen(true), []);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  
  const handleTogglePivotRow = useCallback((key: string) => {
    setExpandedPivotRows(prev => {
        const newSet = new Set(prev);
        if (newSet.has(key)) {
            newSet.delete(key);
        } else {
            newSet.add(key);
        }
        return newSet;
    });
  }, []);

  const handleExpandAllPivotRows = useCallback(() => {
    if (pivotData?.data) {
        const allGroupKeys = pivotData.data
            .filter(row => row.isGroup)
            .map(row => row.key);
        setExpandedPivotRows(new Set(allGroupKeys));
    }
  }, [pivotData]);

  const handleCollapseAllPivotRows = useCallback(() => {
    setExpandedPivotRows(new Set());
  }, []);


  const renderContent = () => {
    if (isLoading) return <div className="flex items-center justify-center h-full"><LoadingSpinner /></div>;
    if (error) return <div className="flex items-center justify-center h-full text-accent-red bg-accent-red/10 p-4 rounded-lg">{error}</div>;
    if (!processedQueryResult) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-light-text-secondary dark:text-text-secondary">
          <p>Define filters and click "Generate" to fetch data.</p>
           {connectionStatus !== 'connected' && (
              <p className="text-sm mt-2 p-2 bg-yellow-500/10 text-yellow-500 rounded-md">Currently using mock data. Connect to a server in the menu for live data.</p>
           )}
        </div>
      );
    }
    if (processedQueryResult.data.length === 0) {
       return <div className="flex items-center justify-center h-full text-light-text-secondary dark:text-text-secondary">No data returned for the selected filters.</div>
    }

    switch (viewMode) {
      case 'table':
        return <DataTable data={displayedData} selection={chartSelection} onClearSelection={clearChartSelection} columnDetails={columnDetails} />;
      case 'pivot':
        return <PivotTable 
            pivotData={pivotData} 
            selection={chartSelection} 
            onClearSelection={clearChartSelection} 
            expandedRows={expandedPivotRows} 
            onToggleExpand={handleTogglePivotRow} 
            columnDetails={columnDetails} 
            onExportData={handleExportPivotData} 
            onExpandAll={handleExpandAllPivotRows}
            onCollapseAll={handleCollapseAllPivotRows}
        />;
      case 'chart':
        return <ChartBuilder
            chartData={chartData}
            config={analysisConfig}
            setAnalysisConfig={setAnalysisConfig}
            selection={chartSelection}
            onSelection={handleChartSelection}
            columnDetails={columnDetails}
            onExportChartData={() => {
                if (chartData.length > 0) {
                    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                    exportToCsv(`chart_export_${timestamp}.csv`, chartData);
                } else {
                    alert("No data available to export for the current chart.");
                }
            }}
        />;
      default: return null;
    }
  };
  
  const allDataColumns = useMemo(() => {
      const baseCols = (processedQueryResult?.data.length > 0 ? Object.keys(processedQueryResult.data[0]) : []);
      const calcCols = calculatedColumns.map(c => c.name);
      const metricCols = calculatedMetrics.map(m => m.name);
      return [...new Set([...baseCols, ...calcCols, ...metricCols])];
  }, [processedQueryResult, calculatedColumns, calculatedMetrics]);
  
  const yAxisKeys = useMemo(() => {
    if (!chartData || chartData.length === 0) return [];
    if (analysisConfig.chartType === 'histogram') return ['count'];
    if (analysisConfig.chartType === 'pie' || analysisConfig.chartType === 'doughnut') return ['value'];
    if (analysisConfig.chartType === 'scatter') return analysisConfig.values.length > 0 ? [analysisConfig.values[0].name] : [];
    if (analysisConfig.chartType === 'bubble') return analysisConfig.values.map(v => v.name);
    
    const xAxisKey = analysisConfig.rows.join(' | ');
    return Object.keys(chartData[0]).filter(k => k !== xAxisKey).sort();
  }, [chartData, analysisConfig.chartType, analysisConfig.rows, analysisConfig.values]);

  return (
    <div className="flex flex-col h-screen bg-light-background dark:bg-background-dark font-sans text-light-text-primary dark:text-text-primary">
      <Menu
        isOpen={isMenuOpen}
        onClose={closeMenu}
        savedQueries={savedQueries}
        saveQuery={saveQuery}
        loadQuery={loadQuery}
        deleteQuery={deleteQuery}
        updateQueryName={updateQueryName}
        theme={theme}
        setTheme={setTheme}
        connectionDetails={connectionDetails}
        setConnectionDetails={setConnectionDetails}
        connectionStatus={connectionStatus}
        handleConnect={handleConnect}
        handleDisconnect={handleDisconnect}
      />
      <CalculatedColumnModal
        isOpen={editingItem !== null}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveCalculatedItem}
        itemToEdit={editingItem?.item || null}
        itemType={editingItem?.type || 'column'}
        existingColumns={availableColumns}
        queryResult={processedQueryResult}
      />
      <Navbar
        viewMode={viewMode}
        setViewMode={setViewMode}
        activeDataset={activeDataset}
        setActiveDataset={handleDatasetChange}
        onMenuClick={openMenu}
        isControlPanelOpen={isControlPanelOpen}
        toggleControlPanel={toggleControlPanel}
        isConfigPanelOpen={isConfigPanelOpen}
        toggleConfigPanel={toggleConfigPanel}
        isMobile={isMobile}
        isPortrait={isPortrait}
        onDownloadPrd={handleDownloadPrd}
      />
      <div className="flex flex-1 overflow-hidden">
        {isControlPanelOpen ? (
            <ControlPanel
              filters={filters}
              setFilters={setFilters}
              handleGenerate={handleGenerate}
              isLoading={isLoading}
              availableColumns={availableColumns}
              columnDetails={columnDetails}
              isControlPanelOpen={isControlPanelOpen}
              onClose={closeControlPanel}
              toggleControlPanel={toggleControlPanel}
              calculatedColumns={calculatedColumns}
              calculatedMetrics={calculatedMetrics}
              onAddItem={openAddItemModal}
              onEditItem={openEditItemModal}
              onDeleteCalculatedColumn={handleDeleteCalculatedColumn}
              onDeleteCalculatedMetric={handleDeleteCalculatedMetric}
              activeDataset={activeDataset}
              isMobile={isMobile}
              width={controlPanelWidth}
              setWidth={setControlPanelWidth}
              query={processedQueryResult?.query || ''}
            />
        ) : (
            <button
                onClick={toggleControlPanel}
                className="hidden md:flex flex-shrink-0 items-start justify-center p-2 pt-4 border-r border-light-border dark:border-border bg-light-panel dark:bg-background-light hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors"
                title="Expand filter panel"
                aria-label="Expand filter panel"
            >
                <FilterIcon className="w-5 h-5" />
            </button>
        )}
        <main className="flex-1 p-2 sm:p-6 overflow-auto">
          {renderContent()}
        </main>
        
        {processedQueryResult && (viewMode === 'pivot' || viewMode === 'chart') && (
            isConfigPanelOpen ? (
                <ConfigPanel
                    viewMode={viewMode}
                    isOpen={isConfigPanelOpen}
                    onClose={toggleConfigPanel}
                    allColumns={allDataColumns}
                    columnDetails={columnDetails}
                    analysisConfig={analysisConfig}
                    setAnalysisConfig={setAnalysisConfig}
                    yAxisKeys={yAxisKeys}
                    processedQueryResult={processedQueryResult}
                    width={configPanelWidth}
                    setWidth={setConfigPanelWidth}
                    isMobile={isMobile}
                    calculatedMetrics={calculatedMetrics}
                />
            ) : (
                <button
                    onClick={toggleConfigPanel}
                    className="hidden md:flex flex-shrink-0 items-start justify-center p-2 pt-4 border-l border-light-border dark:border-border bg-light-panel dark:bg-background-light hover:bg-light-border dark:hover:bg-border text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-colors"
                    title="Expand analysis panel"
                    aria-label="Expand analysis panel"
                >
                    <FilterIcon className="w-5 h-5" />
                </button>
            )
        )}
      </div>
    </div>
  );
};

export default App;