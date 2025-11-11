
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { CalculatedColumn, CalculatedMetric, QueryResult, FormatType } from '../types';
import { CloseIcon, CodeBracketIcon } from './Icons';
import { evaluateDax } from '../services/daxService';

interface CalculatedColumnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (column: { name: string; expression: string; format: FormatType }) => void;
  itemToEdit: CalculatedColumn | CalculatedMetric | null;
  itemType: 'column' | 'metric';
  existingColumns: string[];
  queryResult: QueryResult | null;
}

const DAX_FUNCTIONS = [
    'CALCULATE', 'SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX',
    'TODAY', 'NOW', 'YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND',
    'WEEKDAY', 'DATEDIFF', 'DATE', 'TIME'
];

const CalculatedColumnModal: React.FC<CalculatedColumnModalProps> = ({ isOpen, onClose, onSave, itemToEdit, itemType, existingColumns, queryResult }) => {
  const [name, setName] = useState('');
  const [expression, setExpression] = useState('');
  const [format, setFormat] = useState<FormatType>('number');
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | number | null>(null);

  // --- Intellisense State ---
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [suggestionType, setSuggestionType] = useState<'column' | 'function' | null>(null);
  const [suggestionPosition, setSuggestionPosition] = useState({ top: 0, left: 0 });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suggestionTriggerIndex = useRef<number>(0);


  useEffect(() => {
    if (isOpen) {
      if (itemToEdit) {
        setName(itemToEdit.name);
        setExpression(itemToEdit.expression);
        setFormat(itemToEdit.format || 'number');
      } else {
        setName('');
        setExpression('');
        setFormat('number');
      }
      setError(null);
      setTestResult(null);
      setShowSuggestions(false);
    }
  }, [isOpen, itemToEdit]);
  
  const updateSuggestions = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursorPosition = textarea.selectionStart;
    const textBeforeCursor = textarea.value.substring(0, cursorPosition);

    // Trigger for columns: [
    const columnMatch = textBeforeCursor.match(/\[([^\[]*)$/);
    if (columnMatch) {
      suggestionTriggerIndex.current = columnMatch.index!;
      const filter = columnMatch[1].toLowerCase();
      const filteredCols = existingColumns.filter(col => col.toLowerCase().includes(filter));
      setSuggestions(filteredCols);
      setSuggestionType('column');
      setShowSuggestions(filteredCols.length > 0);
      setActiveSuggestionIndex(0);
      updateSuggestionPosition();
      return;
    }

    // Trigger for functions: word boundary
    const functionMatch = textBeforeCursor.match(/\b(\w+)$/);
    if (functionMatch) {
      suggestionTriggerIndex.current = functionMatch.index!;
      const filter = functionMatch[1].toUpperCase();
      const filteredFuncs = DAX_FUNCTIONS.filter(func => func.startsWith(filter));
       if (filteredFuncs.length > 0 && filter.length > 0) {
        setSuggestions(filteredFuncs);
        setSuggestionType('function');
        setShowSuggestions(true);
        setActiveSuggestionIndex(0);
        updateSuggestionPosition();
        return;
      }
    }

    setShowSuggestions(false);
  };

  const updateSuggestionPosition = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // A common trick to get cursor coords in a textarea
    const div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.visibility = 'hidden';
    div.style.whiteSpace = 'pre-wrap';
    div.style.wordWrap = 'break-word';
    
    // Copy textarea styles
    const style = window.getComputedStyle(textarea);
    ['font', 'padding', 'border', 'width', 'lineHeight'].forEach(prop => {
      div.style[prop as any] = style[prop as any];
    });

    const textUptoCursor = textarea.value.substring(0, textarea.selectionStart);
    div.textContent = textUptoCursor;

    const span = document.createElement('span');
    span.textContent = '.'; // Placeholder to measure position
    div.appendChild(span);

    document.body.appendChild(div);

    const { offsetLeft: left, offsetTop: top, offsetHeight: height } = span;
    
    document.body.removeChild(div);

    setSuggestionPosition({
      top: textarea.offsetTop + top + height,
      left: textarea.offsetLeft + left,
    });
  };

  const handleSelectSuggestion = (selectedIndex: number) => {
    const selectedSuggestion = suggestions[selectedIndex];
    if (!selectedSuggestion) return;

    const textarea = textareaRef.current;
    if (!textarea) return;

    const currentText = textarea.value;
    const startIndex = suggestionTriggerIndex.current;
    const endIndex = textarea.selectionStart;

    let textToInsert = '';
    let cursorOffset = 0;

    if (suggestionType === 'column') {
      textToInsert = `[${selectedSuggestion}]`;
      cursorOffset = textToInsert.length;
    } else if (suggestionType === 'function') {
      textToInsert = `${selectedSuggestion}()`;
      cursorOffset = textToInsert.length - 1; // Place cursor inside parens
    }

    const newText = currentText.substring(0, startIndex) + textToInsert + currentText.substring(endIndex);
    setExpression(newText);
    setShowSuggestions(false);

    // We need to wait for the state update to apply before setting cursor
    setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(startIndex + cursorOffset, startIndex + cursorOffset);
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelectSuggestion(activeSuggestionIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowSuggestions(false);
    }
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(`${itemType === 'column' ? 'Column' : 'Metric'} name cannot be empty.`);
      return;
    }
    if (!expression.trim()) {
        setError('Expression cannot be empty.');
        return;
    }
    const isNameTaken = existingColumns.some(
      (col) => col.toLowerCase() === trimmedName.toLowerCase() && col.toLowerCase() !== itemToEdit?.name.toLowerCase()
    );

    if (isNameTaken) {
      setError(`A column or metric with the name "${trimmedName}" already exists.`);
      return;
    }

    onSave({ name: trimmedName, expression, format });
  };
  
  const handleExpressionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setExpression(e.target.value);
    // Use a timeout to allow the state to update before checking for suggestions
    setTimeout(updateSuggestions, 0);
  };
  
  const handleTest = useCallback(() => {
    if (!queryResult?.data?.[0]) {
      setError("No data available to test against. Please generate data first.");
      setTestResult(null);
      return;
    }
    if (!expression.trim()) {
      setError("Expression cannot be empty.");
      setTestResult(null);
      return;
    }
    setError(null);
    const result = evaluateDax(expression, queryResult.data[0], queryResult.data);
    setTestResult(result);
  }, [queryResult, expression]);

  const isTestDisabled = !expression.trim() || !queryResult?.data?.length;
  let testButtonTitle = '';
  if (isTestDisabled) {
    if (!queryResult?.data?.length) {
      testButtonTitle = 'Generate data before testing an expression.';
    } else { // This implies expression is empty
      testButtonTitle = 'Enter an expression to test.';
    }
  }

  if (!isOpen) return null;

  const title = `${itemToEdit ? 'Edit' : 'Add'} Calculated ${itemType === 'column' ? 'Column' : 'Metric'}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-300"
      aria-labelledby="modal-title" role="dialog" aria-modal="true"
    >
      <div className="fixed inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-light-panel dark:bg-background-light rounded-lg shadow-xl w-full max-w-lg m-4">
        <div className="flex items-center justify-between p-4 border-b border-light-border dark:border-border">
          <h2 id="modal-title" className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-light-border dark:hover:bg-border transition-colors"><CloseIcon className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="col-name" className="block text-sm font-medium mb-1 capitalize">{itemType} Name</label>
              <input
                id="col-name" type="text" value={name} onChange={(e) => setName(e.target.value)}
                placeholder={`e.g., ${itemType === 'column' ? 'totalValue' : 'Total Sales'}`}
                className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
              />
            </div>
            <div>
                <label htmlFor="col-format" className="block text-sm font-medium mb-1">Format</label>
                <select
                    id="col-format"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as FormatType)}
                    className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none"
                >
                    <option value="number">Number</option>
                    <option value="percentage">Percentage</option>
                    <option value="currency">Currency</option>
                    <option value="text">Text</option>
                </select>
            </div>
          </div>
          <div>
            <label htmlFor="col-expr" className="block text-sm font-medium mb-1">DAX Expression</label>
            <div className="relative">
                <textarea
                  ref={textareaRef}
                  id="col-expr"
                  value={expression}
                  onChange={handleExpressionChange}
                  onKeyDown={handleKeyDown}
                  onClick={updateSuggestions} // In case user clicks into a trigger area
                  placeholder="e.g., ([price] * [size])"
                  rows={4}
                  spellCheck="false"
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  className="w-full caret-light-text-primary dark:caret-text-primary bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm font-mono leading-normal focus:ring-2 focus:ring-secondary focus:outline-none whitespace-pre-wrap break-words"
                />
                {showSuggestions && (
                  <ul
                    className="absolute z-20 w-64 bg-light-panel dark:bg-background-dark border border-light-border dark:border-border rounded-md shadow-lg max-h-48 overflow-y-auto"
                    style={{ top: suggestionPosition.top, left: suggestionPosition.left }}
                    onMouseDown={(e) => e.preventDefault()} // Prevent textarea from losing focus
                  >
                    {suggestions.map((suggestion, index) => (
                      <li
                        key={suggestion}
                        onClick={() => handleSelectSuggestion(index)}
                        className={`px-3 py-2 text-sm cursor-pointer flex items-center gap-2 ${index === activeSuggestionIndex ? 'bg-secondary text-white' : 'hover:bg-light-background dark:hover:bg-background-dark'}`}
                      >
                        {suggestionType === 'column' && <CodeBracketIcon className="w-4 h-4 text-primary-light" />}
                        {suggestionType === 'function' && <span className="text-xs font-bold text-purple-400">fx</span>}
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
            <div className="text-xs text-light-text-secondary dark:text-text-secondary mt-1 space-y-1">
                <p>Type <code>[</code> for columns, or begin typing a function name.</p>
                <p>Variable Example: <code>VAR Sales = [price] * [size] RETURN Sales * 0.9</code></p>
                <p>Date Example: <code>DATEDIFF([time], NOW(), "DAY")</code></p>
            </div>
          </div>
          {testResult !== null && (
            <div className="mt-2 p-3 bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md">
              <h4 className="text-sm font-medium text-light-text-secondary dark:text-text-secondary mb-1">Test Result (on first data row):</h4>
              <p className={`text-lg font-mono font-bold ${String(testResult).startsWith('#') ? 'text-accent-red' : 'text-green-500'}`}>
                {typeof testResult === 'number' ? testResult.toLocaleString() : testResult}
              </p>
            </div>
          )}
          {error && <p className="text-sm text-accent-red">{error}</p>}
        </div>
        <div className="flex justify-between items-center gap-3 p-4 bg-light-background dark:bg-background-dark border-t border-light-border dark:border-border rounded-b-lg">
           <button
            onClick={handleTest}
            disabled={isTestDisabled}
            title={testButtonTitle}
            className="px-4 py-2 text-sm font-medium rounded-md border border-secondary text-secondary hover:bg-secondary/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Test Expression
          </button>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 text-sm font-medium rounded-md border border-light-border dark:border-border hover:bg-light-border dark:hover:bg-border transition-colors">Cancel</button>
            <button onClick={handleSave} className="px-4 py-2 text-sm font-medium rounded-md bg-secondary text-white hover:bg-secondary-light transition-colors capitalize">Save {itemType}</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(CalculatedColumnModal);