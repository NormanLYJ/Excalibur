import React, { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area, ScatterChart, Scatter, PieChart, Pie, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, Legend, Cell, LabelList } from 'recharts';
import type { AnalysisConfig, ColumnDetails } from '../types';
import { CustomTooltip, COLORS } from './ChartUtils';

interface PopoutChartProps {
  chartData: any[];
  config: AnalysisConfig;
  columnDetails: Record<string, ColumnDetails>;
}

const PopoutChart: React.FC<PopoutChartProps> = ({ chartData, config, columnDetails }) => {
    const { chartType, rows: xAxisFields, columns: groupByFields, values: yAxisFields } = config;
    const xAxisKey = useMemo(() => xAxisFields.join(' | '), [xAxisFields]);

    const yAxisKeys = useMemo(() => {
        if (!chartData || chartData.length === 0) return [];
        if (chartType === 'histogram') return ['count'];
        if (chartType === 'pie' || chartType === 'doughnut') return ['value'];
        if (chartType === 'scatter' || chartType === 'bubble') return yAxisFields.length > 0 ? [yAxisFields[0].name] : [];
        return Object.keys(chartData[0]).filter(k => k !== xAxisKey).sort();
    }, [chartData, chartType, xAxisKey, yAxisFields]);

    const renderChart = () => {
        if (!chartData || chartData.length === 0) {
            return <div className="flex items-center justify-center h-full text-light-text-secondary dark:text-text-secondary"><p>No chart data available.</p></div>;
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
                        >
                            {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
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

        // All other cartesian charts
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
                <ChartComponent data={chartData} layout={isHorizontal ? 'vertical' : 'horizontal'} stackOffset={isNormalized ? "expand" : undefined} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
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
                            radius={[4, 4, 0, 0] as any}
                        >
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
      <div className="bg-light-panel dark:bg-card w-screen h-screen p-4 flex flex-col">
        <h1 className="text-xl font-bold text-light-text-primary dark:text-text-primary mb-4 flex-shrink-0">
          {config.chartTitle || 'Chart Analytics'}
        </h1>
        <div className="flex-grow min-h-0">
          {renderChart()}
        </div>
      </div>
    );
};

export default React.memo(PopoutChart);
