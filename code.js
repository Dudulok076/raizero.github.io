const functions = {
  parabola: {
    label: 'f(x) = x² + 20x − 300',
    description: 'Uma parábola com duas raízes reais: x = −30 e x = 10.',
    python: 'x**2 + 20*x - 300',
    variable: 'x',
    evaluate: (x) => x * x + 20 * x - 300,
    domain: [-35, 15],
    recommended: [0, 20],
  },
  temperature: {
    label: 'T(t) = 20 + 75 × 10⁻⁰·¹ᵗ − 0,5t − 40',
    description: 'Modelo exponencial de base 10; a raiz positiva fica próxima de t = 5,2.',
    python: '20 + 75 * 10**(-0.1*t) - 0.5*t - 40',
    variable: 't',
    evaluate: (t) => 20 + 75 * 10 ** (-0.1 * t) - 0.5 * t - 40,
    domain: [0, 35],
    recommended: [0, 10],
  },
  quantity: {
    label: 'Q(t) = 50 × 10⁻⁰·²ᵗ + 0,8t − 20',
    description: 'Modelo de base 10 com duas raízes positivas, próximas de t = 2,2 e t = 25.',
    python: '50 * 10**(-0.2*t) + 0.8*t - 20',
    variable: 't',
    evaluate: (t) => 50 * 10 ** (-0.2 * t) + 0.8 * t - 20,
    domain: [0, 30],
    recommended: [0, 5],
  },
  dampedCosine: {
    label: 'f(t) = 10 × 10⁻⁰·²ᵗ cos(t) − 2',
    description: 'Uma oscilação amortecida por uma exponencial de base 10, com raiz próxima de t = 1,2.',
    python: '10 * 10**(-0.2*t) * math.cos(t) - 2',
    variable: 't',
    needsMath: true,
    evaluate: (t) => 10 * 10 ** (-0.2 * t) * Math.cos(t) - 2,
    domain: [0, 10],
    recommended: [1, 1.5],
  },
  growth: {
    label: 'f(t) = t × 10ᵗ − 10',
    description: 'Uma função de crescimento exponencial com raiz em t = 1.',
    python: 't * 10**t - 10',
    variable: 't',
    evaluate: (t) => t * 10 ** t - 10,
    domain: [-2, 1.5],
    recommended: [0, 1.5],
  },
};

const methodNames = {
  bisection: 'Bisseção',
  falsePosition: 'Falsa posição',
  secant: 'Secante',
};
const tolerance = 1e-8;
const maxIterations = 100;
const svgNamespace = 'http://www.w3.org/2000/svg';

const functionSelect = document.getElementById('function-select');
const x0Input = document.getElementById('x0-input');
const x1Input = document.getElementById('x1-input');
const runButton = document.getElementById('run-button');
const randomButton = document.getElementById('random-button');
const chart = document.getElementById('function-chart');
const stepsBody = document.getElementById('steps-body');
const resultStatus = document.getElementById('result-status');
let currentRoot = null;

function getSelectedMethod() {
  return document.querySelector('input[name="method"]:checked').value;
}

function formatNumber(value, digits = 8) {
  if (!Number.isFinite(value)) return '—';
  if (value !== 0 && Math.abs(value) < 1e-5) return value.toExponential(3);
  return Number(value.toPrecision(digits)).toString();
}

function setStatus(message, kind = '') {
  resultStatus.className = `result-status ${kind}`.trim();
  resultStatus.innerHTML = `<span class="status-icon">${kind === 'success' ? '✓' : kind === 'error' ? '!' : '◎'}</span><span>${message}</span>`;
}

function showError(message) {
  currentRoot = null;
  document.getElementById('root-value').textContent = '—';
  document.getElementById('function-value').textContent = '—';
  document.getElementById('iteration-value').textContent = '—';
  document.getElementById('result-method').textContent = 'Verifique os valores iniciais';
  stepsBody.innerHTML = `<tr class="empty-row"><td colspan="4">${message}</td></tr>`;
  setStatus(message, 'error');
  drawChart();
}

function solveBisection(fn, a, b) {
  let fa = fn(a);
  let fb = fn(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) throw new Error('A função não é finita nesses valores.');
  if (fa === 0) return { root: a, iterations: 0, rows: [{ x: a, fx: fa, error: 0 }] };
  if (fb === 0) return { root: b, iterations: 0, rows: [{ x: b, fx: fb, error: 0 }] };
  if (Math.sign(fa) === Math.sign(fb)) throw new Error('Bisseção precisa de sinais opostos nos limites a e b.');

  const rows = [];
  let midpoint = a;
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    midpoint = a + (b - a) / 2;
    const fm = fn(midpoint);
    const error = Math.abs(b - a) / 2;
    if (!Number.isFinite(fm)) throw new Error('A função deixou de ser finita durante o cálculo.');
    rows.push({ x: midpoint, fx: fm, error });
    if (fm === 0 || Math.abs(fm) <= tolerance || error <= tolerance) {
      return { root: midpoint, iterations: iteration, rows };
    }
    if (Math.sign(fa) !== Math.sign(fm)) {
      b = midpoint;
      fb = fm;
    } else {
      a = midpoint;
      fa = fm;
    }
  }
  if (Math.abs(fn(midpoint)) > tolerance) throw new Error('O método não convergiu dentro do limite de iterações.');
  return { root: midpoint, iterations: maxIterations, rows };
}

function solveFalsePosition(fn, a, b) {
  let fa = fn(a);
  let fb = fn(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) throw new Error('A função não é finita nesses valores.');
  if (fa === 0) return { root: a, iterations: 0, rows: [{ x: a, fx: fa, error: 0 }] };
  if (fb === 0) return { root: b, iterations: 0, rows: [{ x: b, fx: fb, error: 0 }] };
  if (Math.sign(fa) === Math.sign(fb)) throw new Error('Falsa posição precisa de sinais opostos nos limites a e b.');

  const rows = [];
  let previous = null;
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const denominator = fb - fa;
    if (denominator === 0) throw new Error('Não foi possível traçar a reta com esses valores iniciais.');
    const root = a - (fa * (b - a)) / denominator;
    const fr = fn(root);
    const error = previous === null ? Math.abs(b - a) : Math.abs(root - previous);
    if (!Number.isFinite(root) || !Number.isFinite(fr)) throw new Error('O cálculo gerou um valor não finito.');
    rows.push({ x: root, fx: fr, error });
    if (fr === 0 || Math.abs(fr) <= tolerance || (previous !== null && error <= tolerance)) {
      return { root, iterations: iteration, rows };
    }
    if (Math.sign(fa) !== Math.sign(fr)) {
      b = root;
      fb = fr;
    } else {
      a = root;
      fa = fr;
    }
    previous = root;
  }
  throw new Error('O método não convergiu dentro do limite de iterações.');
}

function solveSecant(fn, x0, x1) {
  let f0 = fn(x0);
  let f1 = fn(x1);
  if (!Number.isFinite(f0) || !Number.isFinite(f1)) throw new Error('A função não é finita nesses valores.');
  if (f0 === 0) return { root: x0, iterations: 0, rows: [{ x: x0, fx: f0, error: 0 }] };
  if (f1 === 0) return { root: x1, iterations: 0, rows: [{ x: x1, fx: f1, error: 0 }] };

  const rows = [];
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const denominator = f1 - f0;
    if (denominator === 0) throw new Error('Os valores iniciais não definem uma secante: f(x₀) = f(x₁).');
    const next = x1 - (f1 * (x1 - x0)) / denominator;
    const fnNext = fn(next);
    const error = Math.abs(next - x1);
    if (!Number.isFinite(next) || !Number.isFinite(fnNext)) throw new Error('O cálculo gerou um valor não finito.');
    rows.push({ x: next, fx: fnNext, error });
    if (fnNext === 0 || Math.abs(fnNext) <= tolerance || error <= tolerance) {
      return { root: next, iterations: iteration, rows };
    }
    x0 = x1;
    f0 = f1;
    x1 = next;
    f1 = fnNext;
  }
  throw new Error('O método não convergiu dentro do limite de iterações.');
}

function renderSteps(rows) {
  if (!rows.length) {
    stepsBody.innerHTML = '<tr class="empty-row"><td colspan="4">A raiz foi encontrada em um dos valores iniciais.</td></tr>';
    return;
  }
  stepsBody.innerHTML = rows.slice(0, 8).map((row, index) => (
    `<tr><td>${index + 1}</td><td>${formatNumber(row.x)}</td><td>${formatNumber(row.fx)}</td><td>${formatNumber(row.error, 4)}</td></tr>`
  )).join('');
}

function calculate() {
  const rawX0 = x0Input.value.trim();
  const rawX1 = x1Input.value.trim();
  const x0 = Number(rawX0);
  const x1 = Number(rawX1);
  if (!rawX0 || !rawX1 || !Number.isFinite(x0) || !Number.isFinite(x1)) {
    showError('Informe dois valores numéricos válidos.');
    return;
  }
  if (x0 === x1) {
    showError('Os valores iniciais devem ser diferentes.');
    return;
  }

  const selectedFunction = functions[functionSelect.value];
  const method = getSelectedMethod();
  try {
    const result = method === 'bisection'
      ? solveBisection(selectedFunction.evaluate, x0, x1)
      : method === 'falsePosition'
        ? solveFalsePosition(selectedFunction.evaluate, x0, x1)
        : solveSecant(selectedFunction.evaluate, x0, x1);
    currentRoot = result.root;
    const residue = selectedFunction.evaluate(result.root);
    document.getElementById('root-value').textContent = formatNumber(result.root, 10);
    document.getElementById('function-value').textContent = formatNumber(residue, 4);
    document.getElementById('iteration-value').textContent = String(result.iterations);
    document.getElementById('result-method').textContent = `${methodNames[method]} · ${selectedFunction.label}`;
    document.getElementById('plot-subtitle').textContent = `${selectedFunction.label} · raiz destacada`;
    renderSteps(result.rows);
    setStatus('Convergiu com sucesso', 'success');
    drawChart();
  } catch (error) {
    showError(error.message);
  }
}

function pythonModel() {
  const method = getSelectedMethod();
  const selectedFunction = functions[functionSelect.value];
  const functionCode = `def f(${selectedFunction.variable}):\n    return ${selectedFunction.python}`;
  const snippets = {
    bisection: `def bissecao(f, a, b, tol=1e-8, max_iter=100):
    fa, fb = f(a), f(b)
    if fa * fb > 0:
        raise ValueError("O intervalo precisa conter uma raiz")
    for _ in range(max_iter):
        meio = (a + b) / 2
        fm = f(meio)
        if abs(fm) < tol or abs(b - a) / 2 < tol:
            return meio
        if fa * fm < 0:
            b, fb = meio, fm
        else:
            a, fa = meio, fm
    raise RuntimeError("Nao convergiu")`,
    falsePosition: `def falsa_posicao(f, a, b, tol=1e-8, max_iter=100):
    fa, fb = f(a), f(b)
    if fa * fb > 0:
        raise ValueError("O intervalo precisa conter uma raiz")
    for _ in range(max_iter):
        x = a - fa * (b - a) / (fb - fa)
        fx = f(x)
        if abs(fx) < tol:
            return x
        if fa * fx < 0:
            b, fb = x, fx
        else:
            a, fa = x, fx
    raise RuntimeError("Nao convergiu")`,
    secant: `def secante(f, x0, x1, tol=1e-8, max_iter=100):
    for _ in range(max_iter):
        f0, f1 = f(x0), f(x1)
        if f1 == f0:
            raise ZeroDivisionError("Secante indefinida")
        x2 = x1 - f1 * (x1 - x0) / (f1 - f0)
        if abs(x2 - x1) < tol or abs(f(x2)) < tol:
            return x2
        x0, x1 = x1, x2
    raise RuntimeError("Nao convergiu")`,
  };
  const imports = selectedFunction.needsMath ? 'import math\n\n' : '';
  return `${imports}${functionCode}\n\n${snippets[method]}\n\nraiz = ${method === 'bisection' ? 'bissecao' : method === 'falsePosition' ? 'falsa_posicao' : 'secante'}(f, ${x0Input.value || '0'}, ${x1Input.value || '1'})\nprint(f"Raiz aproximada: {raiz:.8f}")`;
}

function updateMethodFields() {
  const method = getSelectedMethod();
  const variable = functions[functionSelect.value].variable;
  const bracketMethod = method !== 'secant';
  document.getElementById('x0-label').textContent = bracketMethod ? 'Limite a' : `Estimativa ${variable}₀`;
  document.getElementById('x1-label').textContent = bracketMethod ? 'Limite b' : `Estimativa ${variable}₁`;
  document.getElementById('input-hint').textContent = bracketMethod
    ? 'A raiz está cercada por dois valores com sinais opostos.'
    : 'A secante parte de duas estimativas; sinais opostos não são obrigatórios.';
  document.getElementById('code-subtitle').textContent = `${methodNames[method]} · implementação`;
  document.getElementById('python-code').textContent = pythonModel();
}

function updateFunction() {
  const selectedFunction = functions[functionSelect.value];
  document.getElementById('function-description').textContent = selectedFunction.description;
  document.getElementById('x0-symbol').textContent = `${selectedFunction.variable}₀`;
  document.getElementById('x1-symbol').textContent = `${selectedFunction.variable}₁`;
  x0Input.value = selectedFunction.recommended[0];
  x1Input.value = selectedFunction.recommended[1];
  currentRoot = null;
  document.getElementById('plot-subtitle').textContent = `${selectedFunction.label} · curva da função`;
  updateMethodFields();
  resetResult();
  drawChart();
}

function resetResult() {
  document.getElementById('root-value').textContent = '—';
  document.getElementById('function-value').textContent = '—';
  document.getElementById('iteration-value').textContent = '—';
  document.getElementById('result-method').textContent = 'Execute o método para calcular';
  stepsBody.innerHTML = '<tr class="empty-row"><td colspan="4">Execute um método para ver as iterações.</td></tr>';
  setStatus('Pronto para calcular');
}

function svgElement(name, attributes = {}, text = '') {
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  if (text) element.textContent = text;
  return element;
}

function drawChart() {
  const selectedFunction = functions[functionSelect.value];
  const functionNotation = selectedFunction.label.split(' = ')[0];
  const functionName = functionNotation.split('(')[0];
  document.getElementById('axis-note').textContent = `Eixo horizontal: ${functionNotation} = 0`;
  document.getElementById('curve-label').textContent = functionNotation;
  document.getElementById('function-value-label').textContent = `${functionName}(raiz)`;
  document.getElementById('iteration-variable').textContent = selectedFunction.variable;
  document.getElementById('function-iteration').textContent = `${functionName}(${selectedFunction.variable}`;
  const [xMin, xMax] = selectedFunction.domain;
  const width = 680;
  const height = 340;
  const margin = { top: 20, right: 22, bottom: 35, left: 47 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const samples = 160;
  const values = [];
  for (let index = 0; index <= samples; index += 1) {
    const x = xMin + ((xMax - xMin) * index) / samples;
    const y = selectedFunction.evaluate(x);
    if (Number.isFinite(y)) values.push(y);
  }
  let yMin = Math.min(0, ...values);
  let yMax = Math.max(0, ...values);
  const padding = (yMax - yMin) * 0.1 || 1;
  yMin -= padding;
  yMax += padding;
  const xMap = (x) => margin.left + ((x - xMin) / (xMax - xMin)) * innerWidth;
  const yMap = (y) => margin.top + ((yMax - y) / (yMax - yMin)) * innerHeight;
  chart.replaceChildren();

  const defs = svgElement('defs');
  const clip = svgElement('clipPath', { id: 'plot-clip' });
  clip.appendChild(svgElement('rect', { x: margin.left, y: margin.top, width: innerWidth, height: innerHeight }));
  defs.appendChild(clip);
  chart.appendChild(defs);

  const axisY = yMap(0);
  const gridGroup = svgElement('g', { 'aria-hidden': 'true' });
  for (let index = 0; index <= 4; index += 1) {
    const x = margin.left + (innerWidth * index) / 4;
    const value = xMin + ((xMax - xMin) * index) / 4;
    gridGroup.appendChild(svgElement('line', { x1: x, y1: margin.top, x2: x, y2: margin.top + innerHeight, stroke: '#edf1ee', 'stroke-width': 1 }));
    gridGroup.appendChild(svgElement('text', { x, y: height - 12, fill: '#9aa5a0', 'font-size': 10, 'font-family': 'DM Mono, monospace', 'text-anchor': 'middle' }, formatNumber(value, 3)));
  }
  for (let index = 0; index <= 4; index += 1) {
    const y = margin.top + (innerHeight * index) / 4;
    const value = yMax - ((yMax - yMin) * index) / 4;
    gridGroup.appendChild(svgElement('line', { x1: margin.left, y1: y, x2: margin.left + innerWidth, y2: y, stroke: '#edf1ee', 'stroke-width': 1 }));
    gridGroup.appendChild(svgElement('text', { x: margin.left - 9, y: y + 3, fill: '#9aa5a0', 'font-size': 9, 'font-family': 'DM Mono, monospace', 'text-anchor': 'end' }, formatNumber(value, 3)));
  }
  chart.appendChild(gridGroup);

  const a = Number(x0Input.value);
  const b = Number(x1Input.value);
  if (Number.isFinite(a) && Number.isFinite(b) && a !== b) {
    const left = Math.max(xMin, Math.min(a, b));
    const right = Math.min(xMax, Math.max(a, b));
    if (left < right) {
      chart.appendChild(svgElement('rect', {
        x: xMap(left), y: margin.top, width: Math.max(0, xMap(right) - xMap(left)), height: innerHeight,
        fill: '#13b39e', opacity: .055, 'clip-path': 'url(#plot-clip)',
      }));
    }
  }
  chart.appendChild(svgElement('line', { x1: margin.left, y1: axisY, x2: margin.left + innerWidth, y2: axisY, stroke: '#bcc8c2', 'stroke-width': 1.3 }));
  chart.appendChild(svgElement('line', { x1: xMap(0), y1: margin.top, x2: xMap(0), y2: margin.top + innerHeight, stroke: '#d9e0dc', 'stroke-width': 1, 'stroke-dasharray': '3 5' }));
  chart.appendChild(svgElement('text', { x: margin.left + innerWidth - 2, y: axisY - 8, fill: '#778680', 'font-size': 10, 'font-family': 'DM Mono, monospace', 'text-anchor': 'end' }, selectedFunction.variable));

  let pathData = '';
  for (let index = 0; index <= samples; index += 1) {
    const x = xMin + ((xMax - xMin) * index) / samples;
    const y = selectedFunction.evaluate(x);
    if (!Number.isFinite(y)) continue;
    pathData += `${pathData ? ' L' : 'M'}${xMap(x).toFixed(2)},${yMap(y).toFixed(2)}`;
  }
  chart.appendChild(svgElement('path', {
    d: pathData, fill: 'none', stroke: '#087c71', 'stroke-width': 2.8,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'clip-path': 'url(#plot-clip)',
  }));
  if (currentRoot !== null && currentRoot >= xMin && currentRoot <= xMax) {
    const rootY = selectedFunction.evaluate(currentRoot);
    chart.appendChild(svgElement('line', { x1: xMap(currentRoot), y1: axisY, x2: xMap(currentRoot), y2: yMap(rootY), stroke: '#f08e6d', 'stroke-width': 1.2, 'stroke-dasharray': '3 4' }));
    chart.appendChild(svgElement('circle', { cx: xMap(currentRoot), cy: yMap(rootY), r: 5.5, fill: '#fff', stroke: '#f08e6d', 'stroke-width': 2.5 }));
  }
}

function randomizeFunction() {
  const choices = Object.keys(functions).filter((key) => key !== functionSelect.value);
  const key = choices[Math.floor(Math.random() * choices.length)];
  functionSelect.value = key;
  updateFunction();
}

function refreshPythonAndChart() {
  document.getElementById('python-code').textContent = pythonModel();
  currentRoot = null;
  document.getElementById('plot-subtitle').textContent = `${functions[functionSelect.value].label} · curva da função`;
  resetResult();
  drawChart();
}

function init() {
  document.getElementById('function-description').textContent = functions[functionSelect.value].description;
  document.getElementById('python-code').textContent = pythonModel();
  drawChart();
  runButton.addEventListener('click', calculate);
  randomButton.addEventListener('click', randomizeFunction);
  functionSelect.addEventListener('change', updateFunction);
  document.querySelectorAll('input[name="method"]').forEach((input) => {
    input.addEventListener('change', () => {
      updateMethodFields();
      refreshPythonAndChart();
    });
  });
  x0Input.addEventListener('input', refreshPythonAndChart);
  x1Input.addEventListener('input', refreshPythonAndChart);
}

init();
