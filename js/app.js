/**
         * ============================================================================
         * CONTROLADOR DE SECCIONES DESPLEGABLES (ACORDEONES)
         * ============================================================================
         */
        function toggleAccordion(bodyId, chevronId) {
            const body = document.getElementById(bodyId);
            const chevron = document.getElementById(chevronId);
            if (!body) return;
            body.classList.toggle('hidden');
            if (chevron) {
                chevron.classList.toggle('chevron-rotated', body.classList.contains('hidden'));
            }
        }

        function setAllResultAccordions(expand) {
            const pairs = [
                ['resProductsDirectBody', 'resProductsDirectChevron'],
                ['resSummaryCardsBody', 'resSummaryCardsChevron'],
                ['resReactantsTableBody', 'resReactantsTableChevron'],
                ['resProductsTableBody', 'resProductsTableChevron'],
                ['resStepsBody', 'resStepsChevron']
            ];
            pairs.forEach(([bodyId, chevronId]) => {
                const body = document.getElementById(bodyId);
                const chevron = document.getElementById(chevronId);
                if (!body) return;
                if (expand) {
                    body.classList.remove('hidden');
                    if (chevron) chevron.classList.remove('chevron-rotated');
                } else {
                    // Mantener siempre visible al menos el resultado directo de productos
                    if (bodyId === 'resProductsDirectBody') {
                        body.classList.remove('hidden');
                        if (chevron) chevron.classList.remove('chevron-rotated');
                    } else {
                        body.classList.add('hidden');
                        if (chevron) chevron.classList.add('chevron-rotated');
                    }
                }
            });
        }

        /**
         * ============================================================================
         * 1. BASE DE DATOS DE LOS 118 ELEMENTOS QUÍMICOS (IUPAC)
         * ============================================================================
         */
        /**
         * ============================================================================
         * 2. ANALIZADOR DE FÓRMULAS QUÍMICAS Y MASA MOLAR
         * ============================================================================
         */
        function parseChemicalFormula(formulaStr) {
            let clean = formulaStr.trim().replace(/\((s|l|g|ac|aq)\)$/i, '');
            if (!clean) throw new Error("Fórmula química vacía.");

            const parts = clean.split(/[·.]/);
            const totalAtoms = {};

            for (let part of parts) {
                if (!part) continue;
                let multMatch = part.match(/^(\d+)(.*)$/);
                let partMult = 1;
                if (multMatch) {
                    partMult = parseInt(multMatch[1], 10);
                    part = multMatch[2];
                }

                const partAtoms = parseGroup(part);
                for (const [el, count] of Object.entries(partAtoms)) {
                    totalAtoms[el] = (totalAtoms[el] || 0) + count * partMult;
                }
            }

            if (Object.keys(totalAtoms).length === 0) {
                throw new Error(`No se reconocieron elementos válidos en "${formulaStr}".`);
            }

            return totalAtoms;
        }

        function parseGroup(str) {
            const stack = [{}];
            let i = 0;

            while (i < str.length) {
                const char = str[i];

                if (char === '(' || char === '[') {
                    stack.push({});
                    i++;
                } else if (char === ')' || char === ']') {
                    if (stack.length <= 1) {
                        throw new Error(`Paréntesis de cierre sin apertura en "${str}".`);
                    }
                    i++;
                    let numStr = '';
                    while (i < str.length && /\d/.test(str[i])) {
                        numStr += str[i++];
                    }
                    const multiplier = numStr ? parseInt(numStr, 10) : 1;
                    const popped = stack.pop();
                    const top = stack[stack.length - 1];
                    for (const [el, count] of Object.entries(popped)) {
                        top[el] = (top[el] || 0) + count * multiplier;
                    }
                } else if (/[A-Z]/.test(char)) {
                    let symbol = char;
                    i++;
                    while (i < str.length && /[a-z]/.test(str[i])) {
                        symbol += str[i++];
                    }
                    if (!ELEMENTS[symbol]) {
                        throw new Error(`Elemento químico desconocido: "${symbol}". Verifica mayúsculas y minúsculas (ej. Co es Cobalto, CO es Monóxido de Carbono).`);
                    }
                    let numStr = '';
                    while (i < str.length && /\d/.test(str[i])) {
                        numStr += str[i++];
                    }
                    const count = numStr ? parseInt(numStr, 10) : 1;
                    const top = stack[stack.length - 1];
                    top[symbol] = (top[symbol] || 0) + count;
                } else {
                    throw new Error(`Carácter inesperado "${char}" en la fórmula "${str}".`);
                }
            }

            if (stack.length !== 1) {
                throw new Error(`Paréntesis sin cerrar en "${str}".`);
            }

            return stack[0];
        }

        function calculateMolarMass(atomsObj) {
            let molarMass = 0;
            for (const [el, count] of Object.entries(atomsObj)) {
                molarMass += ELEMENTS[el].mass * count;
            }
            return molarMass;
        }

        function formatFormulaHTML(formula) {
            return formula
                .replace(/([A-Za-z\)\]])(\d+)/g, '$1<sub>$2</sub>')
                .replace(/·(\d+)/g, '·$1');
        }

        /**
         * ============================================================================
         * 3. BALANCEADOR ALGEBRAICO DE ECUACIONES QUÍMICAS
         * ============================================================================
         */
        function gcd(a, b) {
            a = Math.abs(a);
            b = Math.abs(b);
            while (b !== 0) {
                let t = b;
                b = a % b;
                a = t;
            }
            return a;
        }

        function lcm(a, b) {
            return (a === 0 || b === 0) ? 0 : Math.abs(a * b) / gcd(a, b);
        }

        class Fraction {
            constructor(num, den = 1) {
                if (den === 0) throw new Error("División por cero en balanceo.");
                if (den < 0) { num = -num; den = -den; }
                const common = gcd(num, den);
                this.num = num / common;
                this.den = den / common;
            }
            add(other) { return new Fraction(this.num * other.den + other.num * this.den, this.den * other.den); }
            sub(other) { return new Fraction(this.num * other.den - other.num * this.den, this.den * other.den); }
            mul(other) { return new Fraction(this.num * other.num, this.den * other.den); }
            div(other) { return new Fraction(this.num * other.den, this.den * other.num); }
            isZero() { return this.num === 0; }
        }

        function balanceChemicalEquation(rawEq) {
            const arrowRegex = /\s*(?:->|-->|=>|=|→|⇌)\s*/;
            const sides = rawEq.trim().split(arrowRegex);
            if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) {
                throw new Error("Formato de ecuación inválido. Usa '->' o '=' para separar reactivos y productos (ej: CH4 + O2 -> CO2 + H2O).");
            }

            const parseSide = (sideStr) => {
                return sideStr.split(/\s*\+\s*/).map(token => {
                    const cleanToken = token.trim().replace(/^\d+\s*/, '');
                    if (!cleanToken) throw new Error("Especie química vacía alrededor de '+'.");
                    const atoms = parseChemicalFormula(cleanToken);
                    const molarMass = calculateMolarMass(atoms);
                    return { formula: cleanToken, atoms, molarMass };
                });
            };

            const reactants = parseSide(sides[0]);
            const products = parseSide(sides[1]);

            const reactantElements = new Set();
            const productElements = new Set();
            reactants.forEach(r => Object.keys(r.atoms).forEach(el => reactantElements.add(el)));
            products.forEach(p => Object.keys(p.atoms).forEach(el => productElements.add(el)));

            for (const el of reactantElements) {
                if (!productElements.has(el)) {
                    throw new Error(`El elemento "${el}" (${ELEMENTS[el].name}) está en los reactivos pero falta en los productos.`);
                }
            }
            for (const el of productElements) {
                if (!reactantElements.has(el)) {
                    throw new Error(`El elemento "${el}" (${ELEMENTS[el].name}) está en los productos pero falta en los reactivos.`);
                }
            }

            const elementsList = Array.from(reactantElements);
            const numRows = elementsList.length;
            const numCols = reactants.length + products.length;

            const matrix = [];
            for (let r = 0; r < numRows; r++) {
                const el = elementsList[r];
                const row = [];
                for (let c = 0; c < reactants.length; c++) {
                    row.push(new Fraction(reactants[c].atoms[el] || 0));
                }
                for (let c = 0; c < products.length; c++) {
                    row.push(new Fraction(-(products[c].atoms[el] || 0)));
                }
                matrix.push(row);
            }

            let lead = 0;
            const pivotCols = [];
            for (let r = 0; r < numRows; r++) {
                if (lead >= numCols) break;
                let i = r;
                while (matrix[i][lead].isZero()) {
                    i++;
                    if (i === numRows) {
                        i = r;
                        lead++;
                        if (lead === numCols) break;
                    }
                }
                if (lead === numCols) break;

                [matrix[i], matrix[r]] = [matrix[r], matrix[i]];
                pivotCols.push(lead);

                const divVal = matrix[r][lead];
                for (let j = 0; j < numCols; j++) {
                    matrix[r][j] = matrix[r][j].div(divVal);
                }

                for (let k = 0; k < numRows; k++) {
                    if (k !== r && !matrix[k][lead].isZero()) {
                        const factor = matrix[k][lead];
                        for (let j = 0; j < numCols; j++) {
                            matrix[k][j] = matrix[k][j].sub(factor.mul(matrix[r][j]));
                        }
                    }
                }
                lead++;
            }

            const freeCols = [];
            for (let c = 0; c < numCols; c++) {
                if (!pivotCols.includes(c)) freeCols.push(c);
            }

            if (freeCols.length === 0) {
                throw new Error("La ecuación no tiene solución no trivial. Revisa las fórmulas.");
            }

            const solution = new Array(numCols).fill(null);
            freeCols.forEach(fc => { solution[fc] = new Fraction(1); });

            for (let r = pivotCols.length - 1; r >= 0; r--) {
                const pCol = pivotCols[r];
                let sum = new Fraction(0);
                for (let c = pCol + 1; c < numCols; c++) {
                    if (!matrix[r][c].isZero() && solution[c] !== null) {
                        sum = sum.add(matrix[r][c].mul(solution[c]));
                    }
                }
                solution[pCol] = new Fraction(0).sub(sum);
            }

            let commonDenominator = 1;
            for (const frac of solution) {
                commonDenominator = lcm(commonDenominator, frac.den);
            }

            const coeffs = solution.map(frac => (frac.num * commonDenominator) / frac.den);

            if (coeffs.some(c => c <= 0 || !Number.isInteger(c))) {
                throw new Error("No se pudo balancear la ecuación con coeficientes positivos enteros.");
            }

            let overallGcd = coeffs[0];
            for (let i = 1; i < coeffs.length; i++) {
                overallGcd = gcd(overallGcd, coeffs[i]);
            }
            const finalCoeffs = coeffs.map(c => c / overallGcd);

            reactants.forEach((r, idx) => { r.coeff = finalCoeffs[idx]; });
            products.forEach((p, idx) => { p.coeff = finalCoeffs[reactants.length + idx]; });

            return { reactants, products, elementsList };
        }

        /**
         * ============================================================================
         * 4. INTERFAZ DE USUARIO Y CONTROLADORES
         * ============================================================================
         */
        function showAlert(title, message, type = "error") {
            const box = document.getElementById('alertBox');
            const icon = document.getElementById('alertIcon');
            const titleEl = document.getElementById('alertTitle');
            const msgEl = document.getElementById('alertMessage');

            box.classList.remove('hidden', 'bg-rose-50', 'border-rose-200', 'text-rose-800', 'bg-amber-50', 'border-amber-200', 'text-amber-800', 'bg-teal-50', 'border-teal-200', 'text-teal-800');
            icon.className = 'text-xl mt-0.5 fa-solid ';

            if (type === 'error') {
                box.classList.add('bg-rose-50', 'border-rose-200', 'text-rose-800');
                icon.classList.add('fa-circle-exclamation', 'text-rose-600');
            } else if (type === 'warning') {
                box.classList.add('bg-amber-50', 'border-amber-200', 'text-amber-800');
                icon.classList.add('fa-triangle-exclamation', 'text-amber-600');
            } else {
                box.classList.add('bg-teal-50', 'border-teal-200', 'text-teal-800');
                icon.classList.add('fa-circle-info', 'text-teal-600');
            }

            titleEl.textContent = title;
            msgEl.textContent = message;
            box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function hideAlert() {
            document.getElementById('alertBox').classList.add('hidden');
        }

        function insertArrow() {
            const input = document.getElementById('equationInput');
            const pos = input.selectionStart;
            const val = input.value;
            input.value = val.slice(0, pos) + " -> " + val.slice(pos);
            input.focus();
        }

        function processEquation(presetData = null) {
            hideAlert();
            const eqInput = document.getElementById('equationInput').value;

            try {
                const balanced = balanceChemicalEquation(eqInput);
                currentReaction = balanced;

                const renderSide = (speciesList) => speciesList.map(sp => {
                    const coeffHtml = sp.coeff > 1 ? `<span class="text-teal-600 font-extrabold mr-1">${sp.coeff}</span>` : '';
                    return `${coeffHtml}<span>${formatFormulaHTML(sp.formula)}</span>`;
                }).join(' <span class="text-slate-400 mx-2">+</span> ');

                document.getElementById('balancedDisplay').innerHTML =
                    `${renderSide(balanced.reactants)} <span class="text-teal-600 mx-3">&rarr;</span> ${renderSide(balanced.products)}`;

                const allSpecies = [
                    ...balanced.reactants.map(r => ({ ...r, type: 'Reactivo' })),
                    ...balanced.products.map(p => ({ ...p, type: 'Producto' }))
                ];

                document.getElementById('molarMassesGrid').innerHTML = allSpecies.map(sp => `
                    <div class="bg-white/90 border border-teal-200/70 rounded-xl p-2.5 shadow-xs">
                        <div class="flex items-center justify-between">
                            <span class="font-bold text-slate-800 text-sm chem-formula">${formatFormulaHTML(sp.formula)}</span>
                            <span class="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${sp.type === 'Reactivo' ? 'bg-slate-100 text-slate-600' : 'bg-indigo-50 text-indigo-600'}">${sp.type}</span>
                        </div>
                        <div class="text-xs text-slate-500 mt-1">
                            M = <strong class="text-slate-800">${sp.molarMass.toFixed(3)}</strong> g/mol
                        </div>
                    </div>
                `).join('');

                document.getElementById('balancedSection').classList.remove('hidden');

                const container = document.getElementById('reactantsInputContainer');
                container.innerHTML = balanced.reactants.map((r, idx) => {
                    const defaultAmt = presetData && presetData.reactants[idx] ? presetData.reactants[idx].amount : 100;
                    const defaultUnit = presetData && presetData.reactants[idx] ? presetData.reactants[idx].unit : 'g';
                    const defaultPurity = presetData && presetData.reactants[idx] ? presetData.reactants[idx].purity : 100;
                    const isSuff = presetData && presetData.reactants[idx] && presetData.reactants[idx].sufficient;

                    return `
                        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                            <div class="flex items-center justify-between border-b border-slate-200/80 pb-2">
                                <div class="flex items-center gap-2">
                                    <span class="bg-teal-600 text-white text-xs font-bold px-2 py-0.5 rounded-md">Coef: ${r.coeff}</span>
                                    <span class="font-bold text-base text-slate-900 chem-formula">${formatFormulaHTML(r.formula)}</span>
                                </div>
                                <span class="text-xs font-medium text-slate-500">${r.molarMass.toFixed(2)} g/mol</span>
                            </div>

                            <label class="flex items-center gap-2 text-sm font-semibold text-teal-800 cursor-pointer">
                                <input type="checkbox" id="reactant_sufficient_${idx}" ${isSuff ? 'checked' : ''} onchange="toggleSufficientReactant(${idx})" class="h-4 w-4 accent-teal-600">
                                Cantidad suficiente (en exceso)
                            </label>
                            <div id="reactant_quantity_fields_${idx}" class="grid grid-cols-12 gap-2.5 ${isSuff ? 'opacity-50' : ''}">
                                <div class="col-span-5">
                                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Cantidad Inicial</label>
                                    <input type="number" id="reactant_amt_${idx}" value="${defaultAmt}" ${isSuff ? 'disabled' : ''} min="0" step="any"
                                        class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500">
                                </div>
                                <div class="col-span-4">
                                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Unidad</label>
                                    <select id="reactant_unit_${idx}" ${isSuff ? 'disabled' : ''} class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500">
                                        <option value="g" ${defaultUnit === 'g' ? 'selected' : ''}>Gramos (g)</option>
                                        <option value="mol" ${defaultUnit === 'mol' ? 'selected' : ''}>Moles (mol)</option>
                                    </select>
                                </div>
                                <div class="col-span-3">
                                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Pureza (%)</label>
                                    <input type="number" id="reactant_pur_${idx}" value="${defaultPurity}" min="0.01" max="100" step="any"
                                        class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-sm font-semibold text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500">
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');

                const prodSelect = document.getElementById('yieldProductSelect');
                prodSelect.innerHTML = balanced.products.map((p, idx) =>
                    `<option value="${idx}">${p.formula} (${p.molarMass.toFixed(2)} g/mol)</option>`
                ).join('');

                if (presetData && presetData.yieldPercent !== undefined) {
                    document.getElementById('yieldModeSelect').value = 'percent';
                    document.getElementById('yieldPercentInput').value = presetData.yieldPercent;
                    toggleYieldInputs();
                }

                document.getElementById('stoichInputsSection').classList.remove('hidden');
                document.getElementById('resultsSection').classList.add('hidden');

            } catch (err) {
                showAlert("Error al analizar la ecuación química", err.message, "error");
                document.getElementById('balancedSection').classList.add('hidden');
                document.getElementById('stoichInputsSection').classList.add('hidden');
                document.getElementById('resultsSection').classList.add('hidden');
            }
        }

        function toggleYieldInputs() {
            const mode = document.getElementById('yieldModeSelect').value;
            if (mode === 'percent') {
                document.getElementById('yieldPercentBox').classList.remove('hidden');
                document.getElementById('yieldActualBox').classList.add('hidden');
            } else {
                document.getElementById('yieldPercentBox').classList.add('hidden');
                document.getElementById('yieldActualBox').classList.remove('hidden');
            }
        }

        function toggleSufficientReactant(index) {
            const sufficient = document.getElementById(`reactant_sufficient_${index}`).checked;
            document.getElementById(`reactant_amt_${index}`).disabled = sufficient;
            document.getElementById(`reactant_unit_${index}`).disabled = sufficient;
            const fieldsWrap = document.getElementById(`reactant_quantity_fields_${index}`);
            if (fieldsWrap) {
                fieldsWrap.classList.toggle('opacity-50', sufficient);
            }
        }

        /**
         * ============================================================================
         * 5. MOTOR DE CÁLCULO ESTEQUIOMÉTRICO
         * ============================================================================
         */
        function calculateStoichiometry() {
            hideAlert();
            if (!currentReaction) return;

            const { reactants, products } = currentReaction;
            const reactantData = [];

            for (let i = 0; i < reactants.length; i++) {
                const sufficient = document.getElementById(`reactant_sufficient_${i}`).checked;
                const amtVal = parseFloat(document.getElementById(`reactant_amt_${i}`).value);
                const unit = document.getElementById(`reactant_unit_${i}`).value;
                const purity = parseFloat(document.getElementById(`reactant_pur_${i}`).value);

                if (!sufficient && (isNaN(amtVal) || amtVal <= 0)) {
                    showAlert("Dato inválido", `Por favor ingresa una cantidad positiva mayor a 0 para el reactivo ${reactants[i].formula}.`, "error");
                    return;
                }
                if (isNaN(purity) || purity <= 0 || purity > 100) {
                    showAlert("Pureza fuera de rango", `El porcentaje de pureza de ${reactants[i].formula} debe estar entre 0.01% y 100%.`, "error");
                    return;
                }

                const M = reactants[i].molarMass;
                const coeff = reactants[i].coeff;

                const grossMass = sufficient ? null : ((unit === 'g') ? amtVal : amtVal * M);
                const grossMoles = sufficient ? null : ((unit === 'mol') ? amtVal : amtVal / M);

                const purityFactor = purity / 100;
                const pureMass = sufficient ? null : grossMass * purityFactor;
                const pureMoles = sufficient ? null : grossMoles * purityFactor;

                const stoichRatio = sufficient ? Infinity : pureMoles / coeff;

                reactantData.push({
                    ...reactants[i],
                    inputAmount: amtVal,
                    inputUnit: unit,
                    purity,
                    sufficient,
                    grossMass,
                    grossMoles,
                    pureMass,
                    pureMoles,
                    stoichRatio
                });
            }

            let minRatio = Infinity;
            for (const r of reactantData) {
                if (r.stoichRatio < minRatio) {
                    minRatio = r.stoichRatio;
                }
            }
            if (!Number.isFinite(minRatio)) {
                showAlert("Falta una cantidad conocida", "Ingresa la cantidad de al menos un reactivo. Marca 'Cantidad suficiente' solo en los reactivos cuya cantidad no se especifica.", "error");
                return;
            }

            const EPSILON = 1e-12;
            reactantData.forEach(r => {
                r.isLimiting = !r.sufficient && Math.abs(r.stoichRatio - minRatio) <= EPSILON * Math.max(Math.abs(r.stoichRatio), Math.abs(minRatio), Number.MIN_VALUE);
                r.reactedMoles = minRatio * r.coeff;
                r.reactedMass = r.reactedMoles * r.molarMass;
                r.excessMoles = r.sufficient ? null : Math.max(0, r.pureMoles - r.reactedMoles);
                r.excessMass = r.sufficient ? null : Math.max(0, r.pureMass - r.reactedMass);
            });

            const productData = products.map(p => {
                const theoMoles = minRatio * p.coeff;
                const theoMass = theoMoles * p.molarMass;
                return {
                    ...p,
                    theoMoles,
                    theoMass,
                    actualMoles: theoMoles,
                    actualMass: theoMass
                };
            });

            const yieldMode = document.getElementById('yieldModeSelect').value;
            let yieldPercent = 100;
            let yieldSourceNote = "";

            if (yieldMode === 'percent') {
                yieldPercent = parseFloat(document.getElementById('yieldPercentInput').value);
                if (isNaN(yieldPercent) || yieldPercent < 0 || yieldPercent > 100) {
                    showAlert("Rendimiento inválido", "El porcentaje de rendimiento debe estar entre 0% y 100%.", "error");
                    return;
                }
                yieldSourceNote = `Definido directamente por el usuario (${yieldPercent.toFixed(2)}%).`;
            } else {
                const prodIdx = parseInt(document.getElementById('yieldProductSelect').value, 10);
                const actualAmt = parseFloat(document.getElementById('yieldActualAmount').value);
                const actualUnit = document.getElementById('yieldActualUnit').value;
                const targetProd = productData[prodIdx];

                if (isNaN(actualAmt) || actualAmt < 0) {
                    showAlert("Cantidad real inválida", `Ingresa una cantidad válida obtenida para ${targetProd.formula}.`, "error");
                    return;
                }

                const actualMolesInput = (actualUnit === 'mol') ? actualAmt : actualAmt / targetProd.molarMass;
                yieldPercent = (targetProd.theoMoles === 0) ? 0 : (actualMolesInput / targetProd.theoMoles) * 100;

                if (yieldPercent > 100.0001) {
                    showAlert("Advertencia de Rendimiento > 100%", `La cantidad real ingresada (${actualAmt} ${actualUnit}) supera el máximo teórico posible (${targetProd.theoMass.toFixed(3)} g / ${targetProd.theoMoles.toFixed(4)} mol).`, "warning");
                }
                yieldSourceNote = `Calculado a partir de ${actualAmt} ${actualUnit} obtenidos de ${targetProd.formula}.`;
            }

            const yieldFactor = yieldPercent / 100;
            productData.forEach(p => {
                p.actualMoles = p.theoMoles * yieldFactor;
                p.actualMass = p.theoMass * yieldFactor;
            });

            renderResults(reactantData, productData, yieldPercent, yieldSourceNote, minRatio);
        }

        function renderResults(reactantData, productData, yieldPercent, yieldSourceNote, extentXi) {
            const limitings = reactantData.filter(r => r.isLimiting);
            const excesses = reactantData.filter(r => !r.isLimiting);

            document.getElementById('productOutcomeSummary').innerHTML = productData.map(p => `
                <div class="bg-white border border-emerald-200 rounded-xl px-4 py-3 shadow-xs">
                    <div class="text-xs font-bold uppercase tracking-wider text-emerald-800">${p.formula === 'H2O' ? 'Agua formada (H₂O)' : `Producto formado: ${formatFormulaHTML(p.formula)}`}</div>
                    <div class="text-2xl font-extrabold text-emerald-800 mt-1">Se forman ${p.actualMass.toFixed(3)} g</div>
                    <div class="text-sm text-emerald-700">${p.actualMoles.toFixed(4)} mol de ${formatFormulaHTML(p.formula)} · rendimiento: ${yieldPercent.toFixed(2)}%</div>
                </div>
            `).join('');

            document.getElementById('cardLimitingFormula').innerHTML = limitings.map(r => formatFormulaHTML(r.formula)).join(' y ');
            document.getElementById('cardLimitingDetail').innerHTML = limitings.map(r =>
                `Se consume por completo: <strong>${r.pureMass.toFixed(3)} g</strong> (${r.pureMoles.toFixed(4)} mol puros).`
            ).join('<br>');

            if (excesses.length === 0) {
                document.getElementById('cardExcessFormula').textContent = "Ninguno";
                document.getElementById('cardExcessDetail').textContent = "Proporción estequiométrica exacta: todos los reactivos se consumen por completo.";
            } else {
                document.getElementById('cardExcessFormula').innerHTML = excesses.map(r => formatFormulaHTML(r.formula)).join(', ');
                document.getElementById('cardExcessDetail').innerHTML = excesses.map(r =>
                    r.sufficient
                        ? `Cantidad marcada como suficiente; se considera en exceso.`
                        : `Sobran <strong>${r.excessMass.toFixed(3)} g</strong> (${r.excessMoles.toFixed(4)} mol) sin reaccionar.`
                ).join('<br>');
            }

            const hasImpurities = reactantData.some(r => r.purity < 100);
            document.getElementById('cardPuritySummary').textContent = hasImpurities ? "Reactivos Impuros" : "100% Puros";
            document.getElementById('cardPurityDetail').innerHTML = reactantData.map(r =>
                r.sufficient
                    ? `${r.formula}: pureza <strong>${r.purity}%</strong> (suficiente).`
                    : `${r.formula}: <strong>${r.purity}%</strong> (${r.pureMass.toFixed(2)} g puros de ${r.grossMass.toFixed(2)} g)`
            ).join('<br>');

            document.getElementById('cardYieldValue').textContent = `${yieldPercent.toFixed(2)}%`;
            document.getElementById('cardYieldDetail').textContent = yieldSourceNote;
            document.getElementById('yieldBadgeHeader').textContent = `Rendimiento aplicado: ${yieldPercent.toFixed(2)}%`;

            document.getElementById('reactantsResultsTable').innerHTML = reactantData.map(r => `
                <tr class="hover:bg-slate-50/80 transition">
                    <td class="py-3.5 px-4 font-bold text-slate-900 chem-formula">
                        ${r.coeff > 1 ? `<span class="text-teal-600 mr-1">${r.coeff}</span>` : ''}${formatFormulaHTML(r.formula)}
                        <div class="text-[11px] font-normal text-slate-400">M = ${r.molarMass.toFixed(3)} g/mol</div>
                    </td>
                    <td class="py-3.5 px-4">
                        ${r.isLimiting
                            ? '<span class="inline-flex items-center gap-1 bg-rose-100 text-rose-800 text-xs font-bold px-2.5 py-1 rounded-full"><i class="fa-solid fa-fire-flame-curved text-[10px]"></i> Limitante</span>'
                            : '<span class="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full"><i class="fa-solid fa-plus text-[10px]"></i> En Exceso</span>'
                        }
                    </td>
                    <td class="py-3.5 px-4">
                        ${r.sufficient ? '<div class="font-semibold text-slate-800">Cantidad suficiente</div><div class="text-xs text-slate-500">no especificada</div>' : `<div class="font-semibold text-slate-800">${r.grossMass.toFixed(3)} g</div><div class="text-xs text-slate-500">${r.grossMoles.toFixed(4)} mol</div>`}
                    </td>
                    <td class="py-3.5 px-4 font-semibold text-slate-700">
                        ${r.purity.toFixed(2)}%
                    </td>
                    <td class="py-3.5 px-4 bg-sky-50/40">
                        ${r.sufficient ? '<div class="font-bold text-sky-900">No especificada</div><div class="text-xs text-sky-700">suficiente</div>' : `<div class="font-bold text-sky-900">${r.pureMass.toFixed(3)} g</div><div class="text-xs text-sky-700">${r.pureMoles.toFixed(4)} mol</div>`}
                    </td>
                    <td class="py-3.5 px-4 bg-teal-50/40">
                        <div class="font-bold text-teal-900">${r.reactedMass.toFixed(3)} g</div>
                        <div class="text-xs text-teal-700">${r.reactedMoles.toFixed(4)} mol</div>
                    </td>
                    <td class="py-3.5 px-4 bg-amber-50/40">
                        ${r.isLimiting
                            ? '<span class="text-xs font-medium text-slate-400">0.000 g (0.0000 mol)</span>'
                            : r.sufficient
                                ? '<span class="text-xs font-medium text-amber-800">En exceso; sobrante no calculable</span>'
                            : `<div class="font-bold text-amber-900">${r.excessMass.toFixed(3)} g</div><div class="text-xs text-amber-700">${r.excessMoles.toFixed(4)} mol</div>`
                        }
                    </td>
                </tr>
            `).join('');

            document.getElementById('productsResultsTable').innerHTML = productData.map(p => `
                <tr class="hover:bg-slate-50/80 transition">
                    <td class="py-3.5 px-4 font-bold text-slate-900 chem-formula">
                        ${p.coeff > 1 ? `<span class="text-indigo-600 mr-1">${p.coeff}</span>` : ''}${formatFormulaHTML(p.formula)}
                    </td>
                    <td class="py-3.5 px-4 font-semibold text-slate-700">${p.coeff} mol</td>
                    <td class="py-3.5 px-4 text-slate-600">${p.molarMass.toFixed(3)} g/mol</td>
                    <td class="py-3.5 px-4 bg-slate-50/60">
                        <div class="font-bold text-slate-900">${p.theoMass.toFixed(3)} g</div>
                        <div class="text-xs text-slate-500">${p.theoMoles.toFixed(4)} mol</div>
                    </td>
                    <td class="py-3.5 px-4 bg-indigo-50/50">
                        <div class="font-extrabold text-indigo-900 text-base">${p.actualMass.toFixed(3)} g</div>
                        <div class="text-xs font-semibold text-indigo-700">${p.actualMoles.toFixed(4)} mol</div>
                    </td>
                </tr>
            `).join('');

            const totalReactedMass = reactantData.reduce((acc, r) => acc + r.reactedMass, 0);
            const totalTheoProductMass = productData.reduce((acc, p) => acc + p.theoMass, 0);

            const stepsHTML = `
                <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <strong class="text-teal-800">Paso 1 — Corrección por Pureza y Conversión a Moles Puros:</strong>
                    <ul class="list-disc list-inside mt-1 space-y-1 text-slate-600">
                        ${reactantData.map(r => `
                            <li><strong>${r.formula}</strong>: ${r.sufficient ? `cantidad inicial no especificada; se asume suficiente (pureza ${r.purity}%).` : `${r.grossMass.toFixed(3)} g brutos &times; (${r.purity}% / 100) = <strong>${r.pureMass.toFixed(3)} g puros</strong> &divide; ${r.molarMass.toFixed(3)} g/mol = <strong>${r.pureMoles.toFixed(4)} mol puros</strong>.`}</li>
                        `).join('')}
                    </ul>
                </div>
                <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <strong class="text-rose-800">Paso 2 — Determinación del Reactivo Limitante (Avance máximo de reacción &xi;):</strong>
                    <ul class="list-disc list-inside mt-1 space-y-1 text-slate-600">
                        ${reactantData.map(r => `
                            <li>Para <strong>${r.formula}</strong> (coeficiente = ${r.coeff}): ${r.sufficient ? `cantidad suficiente; no limita el avance.` : `${r.pureMoles.toFixed(4)} mol / ${r.coeff} = <strong>${r.stoichRatio.toFixed(4)} mol de reacción</strong> ${r.isLimiting ? '<span class="text-rose-600 font-bold">&larr; Menor valor (Reactivo Limitante)</span>' : ''}.`}</li>
                        `).join('')}
                    </ul>
                </div>
                <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <strong class="text-indigo-800">Paso 3 — Rendimiento Teórico, Real y Ley de Conservación de la Masa:</strong>
                    <p class="mt-1 text-slate-600">
                        Con un avance estequiométrico de <strong>&xi; = ${extentXi.toFixed(4)} mol</strong>, la masa total de reactivos puros consumidos es <strong>${totalReactedMass.toFixed(3)} g</strong>, lo cual coincide exactamente con la masa total de productos teóricos formados (<strong>${totalTheoProductMass.toFixed(3)} g</strong>). Al aplicar un rendimiento del <strong>${yieldPercent.toFixed(2)}%</strong>, se obtiene una masa real total de productos de <strong>${(totalTheoProductMass * (yieldPercent / 100)).toFixed(3)} g</strong>.
                    </p>
                </div>
            `;
            document.getElementById('stepByStepContainer').innerHTML = stepsHTML;

            const resultsSec = document.getElementById('resultsSection');
            resultsSec.classList.remove('hidden');
            resultsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function loadExample(indexStr) {
            if (indexStr === "") return;
            const idx = parseInt(indexStr, 10);
            const ex = PRESET_EXAMPLES[idx];
            if (!ex) return;

            document.getElementById('equationInput').value = ex.eq;
            processEquation(ex);
            calculateStoichiometry();
        }

        function resetAll() {
            hideAlert();
            document.getElementById('equationInput').value = "";
            document.getElementById('exampleSelect').value = "";
            document.getElementById('balancedSection').classList.add('hidden');
            document.getElementById('stoichInputsSection').classList.add('hidden');
            document.getElementById('resultsSection').classList.add('hidden');
            currentReaction = null;
        }

        function togglePeriodicModal() {
            const modal = document.getElementById('periodicModal');
            modal.classList.toggle('hidden');
            if (!modal.classList.contains('hidden')) {
                renderPeriodicGrid();
                document.getElementById('elementSearchInput').focus();
            }
        }

        function renderPeriodicGrid(filter = "") {
            const grid = document.getElementById('periodicGrid');
            const query = filter.trim().toLowerCase();

            const entries = Object.entries(ELEMENTS).filter(([sym, data]) => {
                if (!query) return true;
                return sym.toLowerCase().includes(query) ||
                       data.name.toLowerCase().includes(query) ||
                       String(data.z) === query;
            });

            grid.innerHTML = entries.map(([sym, data]) => `
                <div class="bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 rounded-xl p-2.5 transition flex flex-col justify-between">
                    <div class="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                        <span>${data.z}</span>
                        <span>u / g·mol⁻¹</span>
                    </div>
                    <div class="text-xl font-extrabold text-slate-900 my-0.5">${sym}</div>
                    <div class="text-xs font-medium text-slate-700 truncate" title="${data.name}">${data.name}</div>
                    <div class="text-xs font-bold text-teal-700 mt-1">${data.mass}</div>
                </div>
            `).join('');
        }

        function filterPeriodicTable() {
            const val = document.getElementById('elementSearchInput').value;
            renderPeriodicGrid(val);
        }

        // Inicializar directamente con el ejemplo del propano (50g al 70% con suficiente O2 al 60% de rendimiento)
        window.onload = function() {
            processEquation(PRESET_EXAMPLES[4]);
            calculateStoichiometry();
        };
