

/*
 * A safe, custom DAX-like expression evaluator.
 * It supports:
 * 1. Row-level arithmetic: `[price] * [size]`
 * 2. Aggregation functions: `SUM`, `AVERAGE`, `COUNT`, `MIN`, `MAX`
 * 3. Date/Time functions: `DATEDIFF`, `YEAR`, `MONTH`, `DAY`, `NOW()`, etc.
 * 4. Context modification via `CALCULATE(expression, filter1, ...)`
 * 5. Variables via `VAR ... RETURN ...` syntax
 * 6. Conditional logic via `IF(condition, true_value, false_value)`
 *
 * The service uses a three-stage process:
 * 1. Tokenizer: Converts the expression string into a stream of tokens.
 * 2. Parser: Builds an Abstract Syntax Tree (AST) from the tokens.
 * 3. Interpreter: Traverses the AST to compute the final value.
 *
 * This approach avoids using `eval()` or `new Function()`, ensuring safety.
 */

// --- 1. TOKENIZER (LEXER) ---
const tokenTypes = {
  NUMBER: 'NUMBER', COLUMN: 'COLUMN', IDENTIFIER: 'IDENTIFIER', STRING: 'STRING',
  PLUS: '+', MINUS: '-', MULTIPLY: '*', DIVIDE: '/',
  LPAREN: '(', RPAREN: ')', COMMA: ',',
  EQUALS: '=', NOT_EQUALS: '<>', GREATER: '>', LESS: '<', GREATER_EQUAL: '>=', LESS_EQUAL: '<=',
  EOF: 'EOF',
};

const tokenRegex = [
  { type: tokenTypes.NUMBER, regex: /^\d+(\.\d+)?/ },
  { type: tokenTypes.COLUMN, regex: /^\[([^\]]+)\]/ },
  { type: tokenTypes.STRING, regex: /^"([^"]*)"/ },
  { type: tokenTypes.IDENTIFIER, regex: /^[A-Za-z_][A-Za-z0-9_]*/ },
  { type: tokenTypes.LPAREN, regex: /^\(/ }, { type: tokenTypes.RPAREN, regex: /^\)/ },
  { type: tokenTypes.COMMA, regex: /^,/ }, { type: tokenTypes.PLUS, regex: /^\+/ },
  { type: tokenTypes.MINUS, regex: /^-/ }, { type: tokenTypes.MULTIPLY, regex: /^\*/ },
  { type: tokenTypes.DIVIDE, regex: /^\// }, { type: tokenTypes.GREATER_EQUAL, regex: /^>=/ },
  { type: tokenTypes.LESS_EQUAL, regex: /^<=/ }, { type: tokenTypes.NOT_EQUALS, regex: /^<>/ },
  { type: tokenTypes.EQUALS, regex: /^=/ }, { type: tokenTypes.GREATER, regex: /^>/ },
  { type: tokenTypes.LESS, regex: /^</ },
];

function tokenize(expression: string) {
  const tokens = [];
  let cursor = 0;
  while (cursor < expression.length) {
    const slice = expression.substring(cursor);
    const whitespaceMatch = slice.match(/^\s+/);
    if (whitespaceMatch) {
      cursor += whitespaceMatch[0].length;
      continue;
    }

    let matched = false;
    for (const { type, regex } of tokenRegex) {
      const match = slice.match(regex);
      if (match) {
        const value = (type === tokenTypes.COLUMN || type === tokenTypes.STRING) ? match[1] : match[0];
        tokens.push({ type, value });
        cursor += match[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) throw new Error(`Unexpected token at: ${slice.substring(0, 10)}...`);
  }
  tokens.push({ type: tokenTypes.EOF });
  return tokens;
}

// --- 2. PARSER (AST BUILDER) ---
class Parser {
  private tokens: any[];
  private pos: number = 0;

  constructor(tokens: any[]) { this.tokens = tokens; }
  private current() { return this.tokens[this.pos]; }
  private advance() { this.pos++; }
  private eat(type: string) {
    if (this.current().type === type) this.advance();
    else throw new Error(`Expected token ${type} but got ${this.current().type}`);
  }

  parse() {
    if (this.current().type === tokenTypes.IDENTIFIER && this.current().value.toUpperCase() === 'VAR') {
      return this.parseVarBlock();
    }
    return this.expression();
  }

  private factor(): any {
    const token = this.current();
    if (token.type === tokenTypes.PLUS || token.type === tokenTypes.MINUS) {
      this.eat(token.type);
      return { type: 'UnaryOp', op: token.type, operand: this.factor() };
    }
    if (token.type === tokenTypes.NUMBER) {
      this.eat(tokenTypes.NUMBER);
      return { type: 'NumberLiteral', value: parseFloat(token.value) };
    }
    if (token.type === tokenTypes.COLUMN) {
      this.eat(tokenTypes.COLUMN);
      return { type: 'Column', name: token.value };
    }
    if (token.type === tokenTypes.LPAREN) {
      this.eat(tokenTypes.LPAREN);
      const node = this.expression();
      this.eat(tokenTypes.RPAREN);
      return node;
    }
    if (token.type === tokenTypes.IDENTIFIER) {
        if (this.tokens[this.pos + 1]?.type === tokenTypes.LPAREN) {
            return this.functionCall();
        } else {
            this.eat(tokenTypes.IDENTIFIER);
            return { type: 'VariableReference', name: token.value };
        }
    }
    throw new Error(`Unexpected token in factor: ${token.type}`);
  }

  private term(): any {
    let node = this.factor();
    while ([tokenTypes.MULTIPLY, tokenTypes.DIVIDE].includes(this.current().type)) {
      const token = this.current();
      this.eat(token.type);
      node = { type: 'BinaryOp', op: token.type, left: node, right: this.factor() };
    }
    return node;
  }
  
  private expression(): any {
    let node = this.term();
    while ([tokenTypes.PLUS, tokenTypes.MINUS].includes(this.current().type)) {
      const token = this.current();
      this.eat(token.type);
      node = { type: 'BinaryOp', op: token.type, left: node, right: this.term() };
    }
    return node;
  }

  private filterExpression(): any {
    const left = this.expression();
    const opToken = this.current();
    if (![tokenTypes.EQUALS, tokenTypes.NOT_EQUALS, tokenTypes.GREATER, tokenTypes.LESS, tokenTypes.GREATER_EQUAL, tokenTypes.LESS_EQUAL].includes(opToken.type)) {
        throw new Error(`Expected filter operator but got ${opToken.type}`);
    }
    this.eat(opToken.type);
    const rightToken = this.current();
    let right;
    if (rightToken.type === tokenTypes.STRING) {
        this.eat(tokenTypes.STRING);
        right = { type: 'StringLiteral', value: rightToken.value };
    } else {
        right = this.expression();
    }
    return { type: 'Filter', op: opToken.type, left, right };
  }
  
  private functionCall(): any {
    const name = this.current().value.toUpperCase();
    this.eat(tokenTypes.IDENTIFIER);
    this.eat(tokenTypes.LPAREN);
    const args = [];
    if (this.current().type !== tokenTypes.RPAREN) {
        if (name === 'CALCULATE') {
            args.push(this.expression());
            while (this.current().type === tokenTypes.COMMA) {
                this.eat(tokenTypes.COMMA);
                args.push(this.filterExpression());
            }
        } else if (name === 'IF') {
            args.push(this.filterExpression()); // Condition
            this.eat(tokenTypes.COMMA);
            args.push(this.expression()); // True part
            this.eat(tokenTypes.COMMA);
            args.push(this.expression()); // False part
        } else {
            args.push(this.expression());
            while (this.current().type === tokenTypes.COMMA) {
                this.eat(tokenTypes.COMMA);
                args.push(this.expression());
            }
        }
    }
    this.eat(tokenTypes.RPAREN);
    return { type: 'FunctionCall', name, args };
  }
  
  private parseVarBlock(): any {
      const declarations = [];
      // A VAR block can contain multiple declarations, each starting with VAR
      while(this.current().type === tokenTypes.IDENTIFIER && this.current().value.toUpperCase() === 'VAR') {
        this.eat(tokenTypes.IDENTIFIER); // Eat VAR
        const varName = this.current().value;
        this.eat(tokenTypes.IDENTIFIER);
        this.eat(tokenTypes.EQUALS);
        const expression = this.expression();
        declarations.push({ type: 'VarDeclaration', name: varName, expression });
      }

      if (this.current().type !== tokenTypes.IDENTIFIER || this.current().value.toUpperCase() !== 'RETURN') {
        throw new Error('Expected RETURN after VAR declarations.');
      }
      this.eat(tokenTypes.IDENTIFIER); // Eat RETURN

      const returnExpr = this.expression();

      return { type: 'VarBlock', declarations, returnExpr };
  }
}

// --- 3. INTERPRETER (AST EVALUATOR) ---
const AGGREGATES = {
    SUM: (data: any[], col: string) => data.reduce((acc, row) => acc + (Number(row[col]) || 0), 0),
    AVERAGE: (data: any[], col: string) => data.length === 0 ? 0 : AGGREGATES.SUM(data, col) / data.length,
    COUNT: (data: any[], col: string) => data.filter(row => row[col] != null).length,
    MIN: (data: any[], col: string) => Math.min(...data.map(row => Number(row[col]))),
    MAX: (data: any[], col: string) => Math.max(...data.map(row => Number(row[col]))),
};

class Interpreter {
  constructor(private allData: Record<string, any>[]) {}
  
  private _parseDate(value: any): Date | null {
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const date = new Date(value);
      return isNaN(date.getTime()) ? null : date;
    }
    return null;
  }

  private DATE_TIME_FUNCTIONS = {
    TODAY: () => {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        return now;
    },
    NOW: () => new Date(),
    YEAR: (d: Date) => d.getUTCFullYear(),
    MONTH: (d: Date) => d.getUTCMonth() + 1,
    DAY: (d: Date) => d.getUTCDate(),
    HOUR: (d: Date) => d.getUTCHours(),
    MINUTE: (d: Date) => d.getUTCMinutes(),
    SECOND: (d: Date) => d.getUTCSeconds(),
    WEEKDAY: (d: Date) => d.getUTCDay() + 1,
    DATE: (y: number, m: number, d: number) => new Date(y, m - 1, d),
    TIME: (h: number, m: number, s: number) => new Date(0, 0, 0, h, m, s),
    DATEDIFF: (d1: Date, d2: Date, interval: string) => {
        const msInSecond = 1000, msInMinute = 60000, msInHour = 3600000, msInDay = 86400000;
        const diffMs = d2.getTime() - d1.getTime();
        switch(interval.toUpperCase()) {
            case 'SECOND': return Math.floor(diffMs / msInSecond);
            case 'MINUTE': return Math.floor(diffMs / msInMinute);
            case 'HOUR': return Math.floor(diffMs / msInHour);
            case 'DAY': return Math.floor(diffMs / msInDay);
            case 'MONTH': return (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
            case 'YEAR': return d2.getFullYear() - d1.getFullYear();
            default: throw new Error(`Unsupported DATEDIFF interval: ${interval}`);
        }
    }
  };


  evaluate(node: any, currentRow: Record<string, any>, contextData?: Record<string, any>[], variables: Record<string, any> = {}): any {
    const data = contextData || [currentRow];
    switch(node.type) {
        case 'NumberLiteral': return node.value;
        case 'StringLiteral': return node.value;
        case 'Column': return currentRow[node.name];
        case 'VariableReference':
            if (node.name in variables) return variables[node.name];
            throw new Error(`Undefined variable: ${node.name}`);
        case 'UnaryOp': {
            const operand = this.evaluate(node.operand, currentRow, data, variables);
            if (typeof operand !== 'number') return NaN;
            if (node.op === '-') return -operand;
            if (node.op === '+') return +operand;
            break;
        }
        case 'BinaryOp':
            const left = this.evaluate(node.left, currentRow, data, variables);
            const right = this.evaluate(node.right, currentRow, data, variables);
            if (typeof left !== 'number' || typeof right !== 'number') return NaN;
            switch(node.op) {
                case '+': return left + right;
                case '-': return left - right;
                case '*': return left * right;
                case '/': return right === 0 ? '#DIV/0!' : left / right;
            }
        case 'FunctionCall': return this.evaluateFunctionCall(node, currentRow, data, variables);
        case 'VarBlock':
            const newScope = Object.create(variables);
            for (const decl of node.declarations) {
                newScope[decl.name] = this.evaluate(decl.expression, currentRow, data, newScope);
            }
            return this.evaluate(node.returnExpr, currentRow, data, newScope);
        default: throw new Error(`Unknown AST node type: ${node.type}`);
    }
  }

  private evaluateFunctionCall(node: any, currentRow: Record<string, any>, data: Record<string, any>[], variables: Record<string, any>) {
    const { name, args } = node;

    if (name === 'CALCULATE') {
        const expressionNode = args[0];
        const filterNodes = args.slice(1);
        const filteredData = this.allData.filter(row => {
            return filterNodes.every(filterNode => this.evaluateFilter(filterNode, row, variables));
        });
        return this.evaluate(expressionNode, currentRow, filteredData, variables);
    }

    if (name === 'IF') {
        const conditionNode = args[0];
        const trueNode = args[1];
        const falseNode = args[2];
        const conditionResult = this.evaluateFilter(conditionNode, currentRow, variables);
        return conditionResult
            ? this.evaluate(trueNode, currentRow, data, variables)
            : this.evaluate(falseNode, currentRow, data, variables);
    }
    
    const evaluatedArgs = args.map((arg: any) => this.evaluate(arg, currentRow, data, variables));

    if (AGGREGATES[name]) {
        if (args[0].type !== 'Column') throw new Error(`${name} requires a column argument.`);
        return AGGREGATES[name](data, args[0].name);
    }
    
    if (this.DATE_TIME_FUNCTIONS[name]) {
        const func = this.DATE_TIME_FUNCTIONS[name];
        const dateArgs = ['YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND', 'WEEKDAY'];
        if (dateArgs.includes(name)) {
            const date = this._parseDate(evaluatedArgs[0]);
            if (!date) return '#VALUE!';
            return func(date);
        }
        if (name === 'DATEDIFF') {
            const d1 = this._parseDate(evaluatedArgs[0]);
            const d2 = this._parseDate(evaluatedArgs[1]);
            const interval = String(evaluatedArgs[2]);
            if (!d1 || !d2) return '#VALUE!';
            return func(d1, d2, interval);
        }
        return func(...evaluatedArgs);
    }

    throw new Error(`Unknown function: ${name}`);
  }

  private evaluateFilter(filterNode: any, row: Record<string, any>, variables: Record<string, any>): boolean {
    const { op, left, right } = filterNode;
    const leftVal = this.evaluate(left, row, [row], variables);
    const rightVal = this.evaluate(right, row, [row], variables);
    
    switch(op) {
        case '=': return leftVal == rightVal;
        case '<>': return leftVal != rightVal;
        case '>': return leftVal > rightVal;
        case '<': return leftVal < rightVal;
        case '>=': return leftVal >= rightVal;
        case '<=': return leftVal <= rightVal;
    }
    return false;
  }
}

// --- Optimization: Cache for parsed expressions (ASTs) ---
const astCache = new Map<string, any>();

function parseExpression(expression: string) {
    if (astCache.has(expression)) {
        return astCache.get(expression);
    }
    const tokens = tokenize(expression);
    const ast = new Parser(tokens).parse();
    astCache.set(expression, ast);
    return ast;
}

// --- MAIN EXPORTED FUNCTION ---
export const evaluateDax = (
    expression: string, 
    currentRow: Record<string, any>,
    allData: Record<string, any>[]
): number | string | null => {
    try {
        if (!expression || !expression.trim()) return null;

        let processedExpression = expression.trim();
        if (processedExpression.startsWith('=')) {
            processedExpression = processedExpression.substring(1);
        }
        
        const ast = parseExpression(processedExpression);
        const result = new Interpreter(allData).evaluate(ast, currentRow);
        
        if (result instanceof Date) {
            if (result.getHours() === 0 && result.getMinutes() === 0 && result.getSeconds() === 0) {
                return result.toISOString().split('T')[0];
            }
            return result.toISOString();
        }
        if (typeof result === 'string') return result;
        return typeof result === 'number' && isFinite(result) ? parseFloat(result.toFixed(4)) : '#ERROR';
    } catch (e) {
        console.error(`DAX Error: ${e instanceof Error ? e.message : String(e)} in expression "${expression}"`);
        return '#ERROR';
    }
};