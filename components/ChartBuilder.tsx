import React, { useMemo, useCallback, useRef, useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area, ScatterChart, Scatter, PieChart, Pie, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, Legend, Cell, Label, LabelList } from 'recharts';
import type { AnalysisConfig, ChartType, ColumnDetails } from '../types';
import { CameraIcon, CheckIcon, EllipsisVerticalIcon, DownloadIcon, SortAscendingIcon, SortDescendingIcon, ExternalLinkIcon } from './Icons';
import { CustomTooltip } from './ChartUtils';


interface ChartBuilderProps {
  chartData: any[];
  config: AnalysisConfig;
  selection: { key: string; value: string | number } | null;
  onSelection: (selection: { key: string; value: string | number } | null) => void;
  columnDetails: Record<string, ColumnDetails>;
  setAnalysisConfig: React.Dispatch<React.SetStateAction<AnalysisConfig>>;
  onExportChartData: () => void;
}

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1', '#D946EF'];

const ChartBuilder: React.FC<ChartBuilderProps> = ({ chartData, config, setAnalysisConfig, selection, onSelection, columnDetails, onExportChartData }) => {
    const [copyStatus, setCopyStatus] = React.useState<'idle' | 'copied'>('idle');
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const { chartType, rows: xAxisFields, columns: groupByFields, values: yAxisFields } = config;
    const xAxisKey = useMemo(() => xAxisFields.join(' | '), [xAxisFields]);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const yAxisKeys = useMemo(() => {
        if (!chartData || chartData.length === 0) return [];
        if (chartType === 'histogram') return ['count'];
        if (chartType === 'pie' || chartType === 'doughnut') return ['value'];
        if (chartType === 'scatter' || chartType === 'bubble') return yAxisFields.length > 0 ? [yAxisFields[0].name] : [];
        return Object.keys(chartData[0]).filter(k => k !== xAxisKey).sort();
    }, [chartData, chartType, xAxisKey, yAxisFields]);
    
    const handleChartClick = (data: any) => {
        if (chartType === 'pie' || chartType === 'doughnut') {
            if (data && data.name) {
                onSelection({ key: xAxisKey, value: data.name });
            }
        } else {
            if (!data || !data.activePayload || !data.activePayload[0]) return;
            const payload = data.activePayload[0].payload;
            onSelection({ key: xAxisKey, value: payload[xAxisKey] });
        }
    };
    
    const handleCopyImage = useCallback(async () => {
        if (!chartContainerRef.current) return;
        const svgElement = chartContainerRef.current.querySelector('svg');
        if (!svgElement) return;

        try {
            const { width, height } = svgElement.getBoundingClientRect();
            const svgData = new XMLSerializer().serializeToString(svgElement);
            const img = new Image();
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);
            
            img.onload = async () => {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                const isDarkTheme = document.documentElement.classList.contains('dark');
                ctx.fillStyle = isDarkTheme ? '#161B22' : '#FFFFFF';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0);
                URL.revokeObjectURL(url);

                canvas.toBlob(async (blob) => {
                    if (blob) {
                        await navigator.clipboard.write([ new ClipboardItem({ 'image/png': blob }) ]);
                        setCopyStatus('copied');
                        setTimeout(() => setCopyStatus('idle'), 2000);
                    }
                }, 'image/png');
            };
            img.src = url;
        } catch (err) {
            console.error('Failed to copy image:', err);
        }
    }, []);

    const handlePopOut = useCallback(() => {
      const key = `popout_chart_${Date.now()}`;
      const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      sessionStorage.setItem(key, JSON.stringify({ chartData, config, columnDetails, theme }));

      const width = 800;
      const height = 600;
      const left = (window.screen.width - width) / 2;
      const top = (window.screen.height - height) / 2;
      
      const windowFeatures = `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,location=no,resizable=yes,scrollbars=yes,status=no`;

      window.open(`/?popout=true&key=${key}`, `KatanaChart_${key}`, windowFeatures);
    }, [chartData, config, columnDetails]);


    const renderChart = () => {
        if (!chartData || chartData.length === 0) {
            return <div className="flex items-center justify-center h-full text-light-text-secondary dark:text-text-secondary"><p>Configure fields to build a chart.</p></div>;
        }

        const isStacked = chartType.includes('stacked') || chartType.includes('normalized');
        const isNormalized = chartType.includes('normalized');
        const isHorizontal = chartType.includes('horizontal');

        // Pie & Doughnut
        if (chartType === 'pie' || chartType === 'doughnut') {
            return (
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={chartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius="80%"
                            innerRadius={chartType === 'doughnut' ? '50%' : '0%'}
                            onClick={handleChartClick}
                            opacity={!selection ? 1 : 0.3}
                        >
                            {chartData.map((entry, index) => (
                                <Cell 
                                    key={`cell-${index}`} 
                                    fill={COLORS[index % COLORS.length]} 
                                    cursor="pointer"
                                    opacity={!selection || (selection.key === xAxisKey && selection.value === entry.name) ? 1 : 0.3}
                                />
                            ))}
                            {config.showDataLabels && <LabelList dataKey="value" position="outside" offset={8} fontSize={10} formatter={(value: number) => value.toLocaleString()} />}
                        </Pie>
                        <Tooltip content={<CustomTooltip columnDetails={columnDetails} />} />
                        <Legend wrapperStyle={{fontSize: "12px"}}/>
                    </PieChart>
                </ResponsiveContainer>
            );
        }

        // Scatter & Bubble
        if (chartType === 'scatter' || chartType === 'bubble') {
            const xField = xAxisFields[0];
            const yField = yAxisFields[0]?.name;
            const sizeField = chartType === 'bubble' && yAxisFields.length > 1 ? yAxisFields[1].name : null;
            
            return (
                <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-light-border dark:stroke-border" />
                        <XAxis type="number" dataKey={xField} name={xField} stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} domain={['dataMin', 'dataMax']} />
                        <YAxis type="number" dataKey={yField} name={yField} stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} />
                        {sizeField && <ZAxis dataKey={sizeField} name={sizeField} range={[100, 1000]} />}
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<CustomTooltip columnDetails={columnDetails} />} />
                        <Legend wrapperStyle={{fontSize: "12px"}} />
                        <Scatter name={groupByFields.join(' | ') || yField} data={chartData} fill={COLORS[0]} />
                    </ScatterChart>
                </ResponsiveContainer>
            );
        }

        // All other cartesian charts (Bar, Line, Area, Histogram)
        const ChartComponent = {
            'bar': BarChart, 'stacked_bar': BarChart, 'normalized_bar': BarChart,
            'horizontal_bar': BarChart, 'stacked_horizontal_bar': BarChart, 'normalized_horizontal_bar': BarChart,
            'line': LineChart,
            'area': AreaChart, 'stacked_area': AreaChart, 'normalized_area': AreaChart,
            'histogram': BarChart
        }[chartType as string] || BarChart;

        const ChartElement = {
            'bar': Bar, 'stacked_bar': Bar, 'normalized_bar': Bar,
            'horizontal_bar': Bar, 'stacked_horizontal_bar': Bar, 'normalized_horizontal_bar': Bar,
            'line': Line,
            'area': Area, 'stacked_area': Area, 'normalized_area': Area,
            'histogram': Bar
        }[chartType as string] || Bar;

        return (
            <ResponsiveContainer width="100%" height="100%">
                <ChartComponent data={chartData} layout={isHorizontal ? 'vertical' : 'horizontal'} stackOffset={isNormalized ? "expand" : undefined} margin={{ top: 5, right: 20, left: 10, bottom: 5 }} onClick={handleChartClick}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-light-border dark:stroke-border" />
                    {isHorizontal ? (
                         <>
                            <XAxis type="number" stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} tickFormatter={isNormalized ? (v) => `${(v*100).toFixed(0)}%` : undefined} />
                            <YAxis type="category" dataKey={xAxisKey} stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} width={80} />
                         </>
                    ) : (
                        <>
                            <XAxis dataKey={xAxisKey} stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} />
                            <YAxis stroke="currentColor" className="text-light-text-secondary dark:text-text-secondary" fontSize={12} tickFormatter={isNormalized ? (v) => `${(v*100).toFixed(0)}%` : undefined} />
                        </>
                    )}
                    <Tooltip content={<CustomTooltip columnDetails={columnDetails} />} cursor={{ fill: 'rgba(139, 92, 246, 0.1)' }}/>
                    <Legend wrapperStyle={{fontSize: "12px"}} />
                    {yAxisKeys.map((key, i) => (
                        <ChartElement 
                            key={String(key)} 
                            type="monotone" 
                            dataKey={String(key)} 
                            stackId={isStacked ? 'a' : undefined}
                            stroke={chartType.startsWith('area') ? COLORS[i % COLORS.length] : 'none'}
                            fill={COLORS[i % COLORS.length]}
                            // FIX: Cast radius to 'any' to resolve a complex TypeScript type inference error. The type of ChartElement can be Line or Area which don't have this prop.
                            radius={[4, 4, 0, 0] as any}
                        >
                          {chartType.startsWith('bar') && chartData.map((entry, index) => (
                                <Cell
                                    key={`cell-${index}`}
                                    cursor="pointer"
                                    opacity={!selection || (selection.key === xAxisKey && selection.value === entry[xAxisKey]) ? 1 : 0.3}
                                />
                            ))}
                          {/* FIX: Removed redundant checks for 'scatter' and 'bubble' chart types which caused a type error, as these types are handled in a separate logic block. */}
                          {config.showDataLabels && (
                              <LabelList 
                                  dataKey={String(key)} 
                                  position={
                                      isHorizontal
                                      ? (config.dataLabelPosition === 'top' ? 'right' : config.dataLabelPosition === 'bottom' ? 'insideLeft' : 'center')
                                      : (config.dataLabelPosition === 'top' ? 'top' : config.dataLabelPosition === 'bottom' ? 'insideBottom' : 'center')
                                  }
                                  offset={5}
                                  fontSize={10}
                                  className="fill-light-text-secondary dark:fill-text-secondary"
                                  formatter={(value: any) => (typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : value)}
                              />
                          )}
                        </ChartElement>
                    ))}
                </ChartComponent>
            </ResponsiveContainer>
        );
    };

    return (
      <div className="bg-light-panel dark:bg-card border border-light-border dark:border-border rounded-lg h-full flex flex-col">
        <header className="p-4 border-b border-light-border dark:border-border flex justify-between items-start flex-shrink-0">
            <div>
                <h3 className="text-lg font-semibold text-light-text-primary dark:text-text-primary">{config.chartTitle || 'Chart Analytics'}</h3>
            </div>
             <div className="relative" ref={menuRef}>
                <button
                    onClick={() => setIsMenuOpen(prev => !prev)}
                    className="p-2 bg-light-panel/60 dark:bg-card/60 rounded-full hover:bg-light-border dark:hover:bg-border backdrop-blur-sm text-light-text-secondary dark:text-text-secondary hover:text-light-text-primary dark:hover:text-text-primary transition-all"
                    title="Chart options"
                    aria-label="Chart options"
                    aria-haspopup="true"
                    aria-expanded={isMenuOpen}
                >
                    <EllipsisVerticalIcon className="w-5 h-5" />
                </button>
                {isMenuOpen && (
                    <div className="absolute top-full right-0 mt-2 w-72 bg-light-panel dark:bg-background-light border border-light-border dark:border-border rounded-lg shadow-2xl z-20">
                        <div className="p-3 space-y-3">
                            <h4 className="text-sm font-semibold text-light-text-primary dark:text-text-primary">Formatting</h4>
                            <div>
                                <label htmlFor="chart-title-menu" className="block text-xs font-medium text-light-text-secondary dark:text-text-secondary mb-1">Chart Title</label>
                                <input
                                    id="chart-title-menu"
                                    type="text"
                                    placeholder="Enter custom title"
                                    value={config.chartTitle || ''}
                                    onChange={(e) => setAnalysisConfig(prev => ({ ...prev, chartTitle: e.target.value }))}
                                    className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                                />
                            </div>
                            <div className="flex items-center justify-between">
                                <label htmlFor="show-data-labels-menu" className="text-sm">Show Data Labels</label>
                                <input
                                    id="show-data-labels-menu"
                                    type="checkbox"
                                    checked={config.showDataLabels || false}
                                    onChange={e => setAnalysisConfig(prev => ({...prev, showDataLabels: e.target.checked}))}
                                    className="h-4 w-4 rounded border-gray-300 text-secondary focus:ring-secondary"
                                />
                            </div>
                            {config.showDataLabels && (
                                <div>
                                    <label htmlFor="label-position-menu" className="block text-xs font-medium text-light-text-secondary dark:text-text-secondary mb-1">Label Position</label>
                                    <select
                                        id="label-position-menu"
                                        value={config.dataLabelPosition || 'top'}
                                        onChange={e => setAnalysisConfig(prev => ({...prev, dataLabelPosition: e.target.value as any}))}
                                        className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                                    >
                                        <option value="top">Outside</option>
                                        <option value="center">Center</option>
                                        <option value="bottom">Inside</option>
                                    </select>
                                </div>
                            )}
                        </div>
                        <div className="border-t border-light-border dark:border-border p-3 space-y-3">
                            <h4 className="text-sm font-semibold text-light-text-primary dark:text-text-primary">Sorting</h4>
                             <div>
                                <label htmlFor="sort-by-menu" className="block text-xs font-medium text-light-text-secondary dark:text-text-secondary mb-1">Sort By</label>
                                <select
                                    id="sort-by-menu"
                                    value={config.sortBy || ''}
                                    onChange={e => {
                                        const newSortBy = e.target.value || undefined;
                                        setAnalysisConfig(prev => ({ ...prev, sortBy: newSortBy, sortDirection: newSortBy ? prev.sortDirection : 'asc' }));
                                    }}
                                    className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-2 py-1.5 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                                >
                                    <option value="">None</option>
                                    {xAxisKey && <option value={xAxisKey}>{xAxisKey} (X-Axis)</option>}
                                    {yAxisKeys.map(key => (
                                        <option key={String(key)} value={String(key)}>{String(key)}</option>
                                    ))}
                                </select>
                            </div>
                            {config.sortBy && (
                                <div>
                                    <label className="block text-xs font-medium text-light-text-secondary dark:text-text-secondary mb-1">Direction</label>
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => setAnalysisConfig(prev => ({...prev, sortDirection: 'asc'}))}
                                            className={`flex-1 flex items-center justify-center gap-1.5 p-1.5 text-xs rounded transition-colors ${config.sortDirection === 'asc' ? 'bg-secondary text-white' : 'bg-light-background dark:bg-background-dark hover:bg-light-border dark:hover:bg-border'}`}
                                        >
                                            <SortAscendingIcon className="w-4 h-4" />
                                            Ascending
                                        </button>
                                        <button
                                            onClick={() => setAnalysisConfig(prev => ({...prev, sortDirection: 'desc'}))}
                                            className={`flex-1 flex items-center justify-center gap-1.5 p-1.5 text-xs rounded transition-colors ${config.sortDirection === 'desc' ? 'bg-secondary text-white' : 'bg-light-background dark:bg-background-dark hover:bg-light-border dark:hover:bg-border'}`}
                                        >
                                            <SortDescendingIcon className="w-4 h-4" />
                                            Descending
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="border-t border-light-border dark:border-border p-1">
                             <button
                                onClick={() => { handlePopOut(); setIsMenuOpen(false); }}
                                className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark"
                            >
                                <ExternalLinkIcon className="w-5 h-5" />
                                <span>Pop out chart</span>
                            </button>
                             <button
                                onClick={() => { handleCopyImage(); setIsMenuOpen(false); }}
                                className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark"
                            >
                                {copyStatus === 'copied' ? <CheckIcon className="w-5 h-5 text-accent-green" /> : <CameraIcon className="w-5 h-5" />}
                                <span>{copyStatus === 'copied' ? 'Copied!' : 'Copy as Image'}</span>
                            </button>
                             <button
                                onClick={() => { onExportChartData(); setIsMenuOpen(false); }}
                                className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-light-background dark:hover:bg-background-dark"
                            >
                                <DownloadIcon className="w-5 h-5" />
                                <span>Export Chart Data (CSV)</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </header>
        
        <main ref={chartContainerRef} className="flex-grow p-4 min-h-[300px] relative">
            {renderChart()}
        </main>
      </div>
    );
};

export default React.memo(ChartBuilder);