import React from 'react';
import type { ColumnDetails, FormatType } from '../types';

export const formatValue = (value: any, format?: FormatType): string => {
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

export const CustomTooltip: React.FC<any> = ({ active, payload, label, columnDetails }) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 bg-light-panel/80 dark:bg-background-light/80 backdrop-blur-sm border border-light-border dark:border-border rounded-lg shadow-lg">
        <p className="label text-light-text-primary dark:text-text-primary font-bold">{`${label}`}</p>
        {payload.map((pld: any, index: number) => {
            const fieldName = pld.name.split(' ')[0];
            const format = columnDetails[fieldName]?.format;
            const formattedValue = formatValue(pld.value, format);
            return (
              <p key={index} style={{ color: pld.color || pld.fill }} className="intro text-sm">{`${pld.name} : ${formattedValue}`}</p>
            )
        })}
         {payload[0].payload.size && <p className="text-sm" style={{ color: payload[0].color || payload[0].fill }}>Size: {payload[0].payload.size.toLocaleString()}</p>}
      </div>
    );
  }
  return null;
};

export const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1', '#D946EF'];
