

import type { Filter, QueryResult, DataSet, ColumnDetails, ConnectionDetails, ConnectionStatus, CalculatedColumn } from '../types';
import { evaluateDax } from './daxService';

// --- Mock Data Generation ---

const generateMockData = () => {
    const transactions = [];
    const rfqOrders = [];
    const symbols = ['AAPL', 'GOOG', 'MSFT', 'AMZN', 'TSLA', 'META', 'NVDA', 'JPM'];
    const clients = ['ClientA', 'HedgeFundX', 'PensionCo', 'BankY', 'MarketMakerZ'];
    const statuses = ['filled', 'pending', 'cancelled', 'expired'];
    const countries = ['USA', 'UK', 'Japan', 'Germany', 'France', 'Canada'];
    const regions = ['AMER', 'EMEA', 'APAC'];
    const exchanges = ['NYSE', 'NASDAQ', 'LSE', 'TSE', 'FWB', 'TSX'];
    const startDate = new Date('2023-11-20T09:00:00.000Z').getTime();

    for (let i = 0; i < 5000; i++) {
        const time = new Date(startDate + i * 1000 * 30 * Math.random());
        const sym = symbols[i % symbols.length];
        const country = countries[i % countries.length];
        const region = regions[i % regions.length];
        const exchange = exchanges[i % exchanges.length];

        // Transactions
        transactions.push({
            time: time.toISOString(),
            sym,
            side: Math.random() < 0.4 ? 'sell' : 'buy',
            price: parseFloat((100 + Math.random() * 400).toFixed(2)),
            size: Math.floor(100 + Math.random() * 4900),
            country,
            region,
            exchange,
        });

        // RFQ Orders
        const status = statuses[i % statuses.length];
        const isFilled = status === 'filled';
        rfqOrders.push({
            orderId: `RFQ-${1000 + i}`,
            time: time.toISOString(),
            sym,
            side: Math.random() < 0.4 ? 'sell' : 'buy',
            price: isFilled ? parseFloat((100 + Math.random() * 400).toFixed(2)) : null,
            size: (Math.floor(10 + Math.random() * 90)) * 1000,
            client: clients[i % clients.length],
            status,
            country,
            region,
            exchange,
        });
    }
    return { transactions, rfq_orders: rfqOrders };
};

const mockData = generateMockData();

export const checkKdbConnection = async (connectionDetails: ConnectionDetails): Promise<{ status: 'ok' }> => {
  const { host, port, username, password } = connectionDetails;
  const endpoint = `http://${host}:${port}/api/health`;

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': 'Basic ' + btoa(`${username}:${password}`)
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Connection check failed: ${response.status} ${errorText || response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Connection check failed:", error);
    if (error instanceof TypeError) { // Network error
        throw new Error(`Could not connect to the server at ${host}:${port}. Is it running?`);
    }
    throw error;
  }
};


const schemas = {
  transactions: {
    tableName: 'trade',
    columns: ['time', 'sym', 'side', 'price', 'size', 'country', 'region', 'exchange']
  },
  rfq_orders: {
    tableName: 'rfq',
    columns: ['orderId', 'time', 'sym', 'side', 'price', 'size', 'client', 'status', 'country', 'region', 'exchange']
  }
}

export const getColumnsForDataset = (dataset: DataSet): string[] => {
  return schemas[dataset].columns;
};

export const getColumnDetails = (dataset: DataSet): Record<string, ColumnDetails> => {
    const data = mockData[dataset];
    if (!data || data.length === 0) return {};

    const details: Record<string, ColumnDetails> = {};
    const columns = schemas[dataset].columns;

    // Determine column types based on first non-null value for robustness
    const columnTypes: Record<string, 'string' | 'number' | 'datetime'> = {};
    for (const col of columns) {
        if (col === 'time') {
            columnTypes[col] = 'datetime';
            continue;
        }
        const firstNonNullValue = data.find(row => row[col] != null)?.[col];
        if (typeof firstNonNullValue === 'number') {
            columnTypes[col] = 'number';
        } else if (typeof firstNonNullValue === 'string') {
            columnTypes[col] = 'string';
        }
    }
    
    // Optimization: Collect unique values for all string columns in a single pass
    const stringColumns = columns.filter(col => columnTypes[col] === 'string');
    const uniqueValuesByColumn: Record<string, Set<string>> = {};
    stringColumns.forEach(col => {
        uniqueValuesByColumn[col] = new Set();
    });

    for (const row of data) {
        for (const col of stringColumns) {
            if (row[col] != null) {
              uniqueValuesByColumn[col].add(String(row[col]));
            }
        }
    }

    for (const col of columns) {
        if (columnTypes[col] === 'number') {
            details[col] = { type: 'number' };
        } else if (columnTypes[col] === 'datetime') {
            details[col] = { type: 'datetime' };
        } else if (columnTypes[col] === 'string') {
            const uniqueValues = Array.from(uniqueValuesByColumn[col]).sort();
            details[col] = { type: 'string', uniqueValues };
        }
    }
    return details;
};

const applyFilters = (data: Record<string, any>[], filters: Filter[], allColumnDetails: Record<string, ColumnDetails>): Record<string, any>[] => {
    if (!filters || filters.length === 0) {
        return data;
    }

    return data.filter(row => {
        return filters.every(filter => {
            if (!filter.column || filter.value === undefined) {
                return true; // Skip incomplete filters
            }
            const columnDetail = allColumnDetails[filter.column];
            const rowValue = row[filter.column];

            if (rowValue === undefined || rowValue === null) {
                return false;
            }
            
            if (columnDetail?.type === 'datetime') {
                const rowDate = new Date(rowValue);
                if (isNaN(rowDate.getTime())) return false;

                if (filter.operator === 'between') {
                    if (typeof filter.value !== 'object' || !filter.value) return true;
                    const { start, end } = filter.value as { start: string; end: string };
                    if (!start || !end) return true;
                    const startDate = new Date(start);
                    const endDate = new Date(end);
                    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return true;
                    return rowDate >= startDate && rowDate <= endDate;
                }
                
                if (typeof filter.value !== 'string' || filter.value === '') return true;
                const filterDate = new Date(filter.value);
                if (isNaN(filterDate.getTime())) return true;

                switch (filter.operator) {
                    case '=': return rowDate.getTime() === filterDate.getTime();
                    case 'after': return rowDate > filterDate;
                    case 'before': return rowDate < filterDate;
                    default: return true;
                }
            } else if (columnDetail?.type === 'number') {
                if (filter.value === '') return true;
                const filterValueNum = Number(filter.value);
                if (isNaN(filterValueNum)) return true;
                switch (filter.operator) {
                    case '=': return rowValue === filterValueNum;
                    case '<>': return rowValue !== filterValueNum;
                    case '>': return rowValue > filterValueNum;
                    case '<': return rowValue < filterValueNum;
                    case '>=': return rowValue >= filterValueNum;
                    case '<=': return rowValue <= filterValueNum;
                    default: return true;
                }
            } else { // String comparison
                const rowValueStr = String(rowValue).toLowerCase();

                switch (filter.operator) {
                    case 'in':
                        if (!Array.isArray(filter.value)) return true;
                        if (filter.value.length === 0) return false;
                        return filter.value.map(v => String(v).toLowerCase()).includes(rowValueStr);
                    case 'not in':
                        if (!Array.isArray(filter.value)) return true;
                        if (filter.value.length === 0) return true;
                        return !filter.value.map(v => String(v).toLowerCase()).includes(rowValueStr);
                    case '=': 
                        if (filter.value === '') return true;
                        return rowValueStr === String(filter.value).toLowerCase();
                    case '<>': 
                        if (filter.value === '') return true;
                        return rowValueStr !== String(filter.value).toLowerCase();
                    default: return true;
                }
            }
        });
    });
};


export const fetchKdbData = async (
    filters: Filter[], 
    dataset: DataSet,
    calculatedColumns: CalculatedColumn[],
    connectionDetails: ConnectionDetails,
    connectionStatus: ConnectionStatus,
): Promise<QueryResult> => {

  // --- MOCK DATA LOGIC (FALLBACK) ---
  if (connectionStatus !== 'connected') {
    console.warn("Not connected to KDB+. Using mock data.");
    const { tableName } = schemas[dataset];
    const allColumnDetails = getColumnDetails(dataset);

    const dataWithCalculatedCols = mockData[dataset].map(row => {
        const newRow = { ...row };
        for (const col of calculatedColumns) {
            newRow[col.name] = evaluateDax(col.expression, row, mockData[dataset]);
        }
        return newRow;
    });

    calculatedColumns.forEach(cc => {
        allColumnDetails[cc.name] = { type: 'number', format: cc.format || 'number' };
    });

    // This query string is for display purposes only.
    const whereClauses = filters
      .filter(f => f.column && f.value !== undefined)
      .map(f => {
        const details = allColumnDetails[f.column];
        let value = f.value;
        if (details?.type === 'datetime') {
            if (f.operator === 'between' && typeof f.value === 'object' && f.value) {
                const { start, end } = f.value as {start: string, end: string};
                if (!start || !end) return null;
                return `${f.column} within (${start.replace('T', 'D')};${end.replace('T', 'D')})`;
            }
            if (typeof f.value !== 'string' || !f.value) return null;
            return `${f.column} ${f.operator === 'after' ? '>' : f.operator === 'before' ? '<' : '='} ${String(f.value).replace('T', 'D')}`;
        } else if (details && details.type === 'string' && f.column !== 'orderId') {
          if (Array.isArray(value)) {
            if (value.length === 0) return null;
            if (f.operator === 'not in') {
              return `not ${f.column} in (\`${value.join(';\`')})`;
            }
            return `${f.column} ${f.operator} (\`${value.join(';\`')})`;
          }
          if (String(value).trim() === '') return null;
          value = `\`${value}`;
        } else {
          if (String(value).trim() === '') return null;
        }
        return `${f.column} ${f.operator} ${value}`;
      })
      .filter(Boolean)
      .join(', ');

    const query = `select from ${tableName}${whereClauses.length > 0 ? ` where ${whereClauses}` : ''}`;
    
    await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));

    const data = applyFilters(dataWithCalculatedCols, filters, allColumnDetails);
    return { query, data };
  }

  // --- REAL KDB+ CONNECTION LOGIC (PYTHON BACKEND) ---
  console.log("Fetching data from live KDB+ via Python backend...");
  const { host, port, username, password } = connectionDetails;
  const endpoint = `http://${host}:${port}/api/query`; 

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + btoa(`${username}:${password}`)
      },
      body: JSON.stringify({ dataset, filters, calculatedColumns })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`KDB+ query failed: ${response.status} ${errorText}`);
    }

    const result = await response.json();
    
    if (typeof result.query !== 'string' || !Array.isArray(result.data)) {
        throw new Error("Invalid response format from server. Expected { query: string, data: array }.");
    }

    return result;

  } catch (error) {
    console.error("Failed to fetch from KDB+ backend:", error);
    if (error instanceof TypeError) { // Network error
        throw new Error(`Could not query the server at ${host}:${port}. Is it running?`);
    }
    throw error;
  }
};