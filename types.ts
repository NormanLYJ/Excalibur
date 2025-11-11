export interface Filter {
  id: number;
  column: string;
  operator: string;
  value: string | number | { start: string; end: string } | string[];
}

export interface QueryResult {
  query: string;
  data: Record<string, any>[];
}

export type ViewMode = 'table' | 'pivot' | 'chart';

export type ChartType =
  // Column (Vertical Bar)
  | 'bar' // This is the existing default (grouped vertical bars)
  | 'stacked_bar'
  | 'normalized_bar'
  // Bar (Horizontal)
  | 'horizontal_bar'
  | 'stacked_horizontal_bar'
  | 'normalized_horizontal_bar'
  // Pie
  | 'pie'
  | 'doughnut'
  // Line
  | 'line'
  // Area
  | 'area'
  | 'stacked_area'
  | 'normalized_area'
  // Scatter/Bubble
  | 'scatter'
  | 'bubble'
  // Distribution
  | 'histogram'
  // Other
  | 'heatmap';


export type AggregationType = 'sum' | 'average' | 'count' | 'min' | 'max' | 'metric';

export interface ValueField {
  name: string;
  agg: AggregationType;
}

export interface AnalysisConfig {
  // Pivot & Chart structure
  rows: string[];      // Mapped to X-Axis for charts
  columns: string[];   // Mapped to Group By/Series for charts
  values: ValueField[];    // Mapped to Y-Axis for charts
  filters: string[];
  filterValues: Record<string, string[]>;

  // Chart specific settings
  chartType: ChartType;
  histogramBins?: number;
  trendline?: boolean;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  chartTitle?: string;
  showDataLabels?: boolean;
  dataLabelPosition?: 'top' | 'center' | 'bottom';
}

export type DataSet = 'transactions' | 'rfq_orders';

export type FormatType = 'number' | 'percentage' | 'currency' | 'text';

export interface CalculatedColumn {
  id: number;
  name: string;
  expression: string;
  format?: FormatType;
}

export interface CalculatedMetric {
  id: number;
  name: string;
  expression: string;
  format?: FormatType;
}

export interface SavedQuery {
  id: number;
  name: string;
  filters: Filter[];
  viewMode: ViewMode;
  analysisConfig: AnalysisConfig;
  dataset: DataSet;
  calculatedColumns?: CalculatedColumn[];
  calculatedMetrics?: CalculatedMetric[];
}

export type Theme = 'light' | 'dark';

export interface ColumnDetails {
    type: 'string' | 'number' | 'datetime';
    uniqueValues?: string[];
    format?: FormatType;
}

export interface ConnectionDetails {
  host: string;
  port: string;
  username: string;
  password?: string;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';