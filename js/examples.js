// Ejemplos precargados para la aplicación.
const PRESET_EXAMPLES = [
    {
        eq: "Fe2O3 + CO -> Fe + CO2",
        reactants: [
            { amount: 150, unit: "g", purity: 85 },
            { amount: 90,  unit: "g", purity: 100 }
        ],
        yieldPercent: 92
    },
    {
        eq: "CH4 + O2 -> CO2 + H2O",
        reactants: [
            { amount: 32,  unit: "g", purity: 95 },
            { amount: 5,   unit: "mol", purity: 100 }
        ],
        yieldPercent: 88
    },
    {
        eq: "H2SO4 + Al(OH)3 -> Al2(SO4)3 + H2O",
        reactants: [
            { amount: 2.5, unit: "mol", purity: 98 },
            { amount: 120, unit: "g",   purity: 90 }
        ],
        yieldPercent: 85
    },
    {
        eq: "N2 + H2 -> NH3",
        reactants: [
            { amount: 140, unit: "g", purity: 100 },
            { amount: 35,  unit: "g", purity: 100 }
        ],
        yieldPercent: 78
    },
    {
        eq: "C3H8 + O2 -> CO2 + H2O",
        reactants: [
            { amount: 50,  unit: "g", purity: 70 },
            { amount: 100, unit: "g", purity: 100, sufficient: true }
        ],
        yieldPercent: 60
    },
    {
        eq: "AgNO3 + CaCl2 -> AgCl + Ca(NO3)2",
        reactants: [
            { amount: 85,  unit: "g", purity: 99 },
            { amount: 40,  unit: "g", purity: 92 }
        ],
        yieldPercent: 94
    },
    {
        eq: "Al + Fe2O3 -> Al2O3 + Fe",
        reactants: [
            { amount: 60,  unit: "g", purity: 95 },
            { amount: 200, unit: "g", purity: 88 }
        ],
        yieldPercent: 90
    }
];

let currentReaction = null;
