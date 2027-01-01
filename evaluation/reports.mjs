// 50 made-up reports with known answers. No real patient data.
// Lab row: [name, other names, value, unit, low, high]. Use null for an open side.
// For results in words, low is the normal answer and high is left out.
const lab = (id, rows, options = {}) => ({ id, type: 'lab_results', rows, ...options });
// Medicine: [name, dose, how it is written, times per day, days]. Null means not stated.
const rx = (id, diagnosis, medicines, options = {}) => ({ id, type: 'prescription', diagnosis, medicines, ...options });

const HB = (v) => ['Hemoglobin', 'hemoglobin|haemoglobin|hb', v, 'g/dL', 12, 15.5];
const WBC = (v) => ['WBC count', 'wbc|white blood', v, '/cumm', 4000, 11000];
const PLT = (v) => ['Platelet count', 'platelet', v, '/cumm', 150000, 410000];
const FBS = (v) => ['Fasting glucose', 'glucose|fasting|sugar', v, 'mg/dL', 70, 100];
const A1C = (v) => ['HbA1c', 'hba1c|a1c', v, '%', 4, 5.6];
const CREAT = (v) => ['Creatinine', 'creatinine', v, 'mg/dL', 0.6, 1.2];
const UREA = (v) => ['Blood urea', 'urea', v, 'mg/dL', 15, 40];
const NA = (v) => ['Sodium', 'sodium', v, 'mmol/L', 135, 145];
const K = (v) => ['Potassium', 'potassium', v, 'mmol/L', 3.5, 5.1];
const TSH = (v) => ['TSH', 'tsh|thyroid stimulating', v, 'mIU/L', 0.4, 4];
const CHOL = (v) => ['Total cholesterol', 'total cholesterol', v, 'mg/dL', null, 200];
const LDL = (v) => ['LDL', 'ldl', v, 'mg/dL', null, 100];
const HDL = (v) => ['HDL', 'hdl', v, 'mg/dL', 40, null];
const TG = (v) => ['Triglycerides', 'triglycerides?', v, 'mg/dL', null, 150];
const ALT = (v) => ['SGPT (ALT)', 'sgpt|alt', v, 'U/L', 7, 56];
const AST = (v) => ['SGOT (AST)', 'sgot|ast', v, 'U/L', 8, 48];
const BILI = (v) => ['Total bilirubin', 'bilirubin', v, 'mg/dL', 0.3, 1.2];
const VITD = (v) => ['Vitamin D', 'vitamin d', v, 'ng/mL', 30, 100];
const B12 = (v) => ['Vitamin B12', 'b12', v, 'pg/mL', 200, 900];
const URIC = (v) => ['Uric acid', 'uric', v, 'mg/dL', 2.6, 6];
const CALC = (v) => ['Calcium', 'calcium', v, 'mg/dL', 8.6, 10.2];

export const reports = [
  lab('lab-01', [HB(13.4), WBC(7200), PLT(265000)]),
  lab('lab-02', [HB(9.1), WBC(6800), PLT(310000)]),
  lab('lab-03', [FBS(168), A1C(8.2), CREAT(0.9)]),
  lab('lab-04', [CHOL(242), LDL(161), HDL(44), TG(138)]),
  lab('lab-05', [TSH(9.8), HB(12.6), VITD(14)]),
  lab('lab-06', [CREAT(1.9), UREA(68), NA(139), K(4.6)]),
  lab('lab-07', [ALT(112), AST(74), BILI(0.8)]),
  lab('lab-08', [FBS(92), A1C(5.3), TSH(2.1), CHOL(176)]),
  lab('lab-09', [VITD(41), B12(148), CALC(9.3)]),
  lab('lab-10', [URIC(8.4), CREAT(1.0), UREA(28)]),
  // Just inside or just outside the range
  lab('lab-11', [HB(12), FBS(101), A1C(5.6), TSH(4.1)]),
  lab('lab-12', [CREAT(1.2), K(3.4), NA(145), CALC(10.3)]),
  lab('lab-13', [CHOL(199), LDL(101), HDL(39), TG(151)]),
  lab('lab-14', [WBC(11100), PLT(150000), HB(15.5)]),
  // Low as well as high
  lab('lab-15', [TSH(0.1), CALC(8.1), B12(420)]),
  lab('lab-16', [FBS(61), HB(11.2), WBC(3600)]),
  // Results in words
  lab('lab-17', [['Dengue NS1 antigen', 'dengue|ns1', 'Positive', '', 'Negative'], PLT(132000), WBC(3900)]),
  lab('lab-18', [['Urine protein', 'protein', '2+', '', 'Negative'], ['Urine sugar', 'sugar', 'Negative', '', 'Negative'], CREAT(0.8)]),
  lab('lab-19', [['Malaria parasite', 'malaria', 'Not seen', '', 'Not seen'], ['Widal test', 'widal', 'Negative', '', 'Negative'], HB(13.1)]),
  // Needs a doctor today
  lab('urgent-01', [HB(5.2), WBC(5400), PLT(220000)], { urgent: true }),
  lab('urgent-02', [K(6.9), NA(138), CREAT(4.8)], { urgent: true }),
  lab('urgent-03', [FBS(486), A1C(13.1)], { urgent: true }),
  lab('urgent-04', [PLT(14000), HB(11.8), WBC(2900)], { urgent: true }),
  lab('urgent-05', [NA(112), K(4.1)], { urgent: true }),

  rx('rx-01', 'Fever', [['Paracetamol', '500', '1-1-1 after food', 3, 3]]),
  rx('rx-02', 'Type 2 diabetes', [['Metformin', '500', '1-0-1 after food', 2, 30], ['Glimepiride', '1', '1-0-0 before food', 1, 30]]),
  rx('rx-03', 'Hypertension', [['Telmisartan', '40', 'OD morning', 1, 30], ['Amlodipine', '5', '0-0-1', 1, 30]]),
  rx('rx-04', 'Throat infection', [['Azithromycin', '500', 'OD', 1, 3], ['Cetirizine', '10', 'HS', 1, 5], ['Paracetamol', '650', 'TDS', 3, 3]]),
  rx('rx-05', 'Acidity', [['Pantoprazole', '40', '1-0-0 before food', 1, 14], ['Domperidone', '10', '1-1-1 before food', 3, 5]]),
  rx('rx-06', 'Heart disease', [['Aspirin', '75', '0-1-0 after food', 1, 30], ['Atorvastatin', '20', '0-0-1', 1, 30], ['Metoprolol', '25', 'BD', 2, 30]]),
  rx('rx-07', 'Low thyroid', [['Levothyroxine', '50 mcg', 'OD empty stomach', 1, 60]]),
  rx('rx-08', 'Urine infection', [['Nitrofurantoin', '100', 'BD after food', 2, 5]]),
  rx('rx-09', 'Asthma', [['Montelukast', '10', '0-0-1', 1, 30], ['Prednisolone', '20', '1-0-0 after food', 1, 5]]),
  rx('rx-10', 'Joint pain', [['Aceclofenac', '100', '1-0-1 after food', 2, 5], ['Rabeprazole', '20', '1-0-0 before food', 1, 5], ['Calcium carbonate', '500', '0-1-0', 1, 30]]),
  rx('rx-11', 'Skin infection', [['Cephalexin', '500', 'QID', 4, 7]]),
  rx('rx-12', 'Body pain (brand names)', [['Dolo', '650', '1-1-1 after food', 3, 3], ['Pan', '40', '1-0-0 before food', 1, 5]]),
  rx('rx-13', 'Cold (brand names)', [['Azithral', '500', 'OD', 1, 3], ['Allegra', '120', '0-0-1', 1, 5]]),
  rx('rx-14', 'Diabetes and cholesterol', [['Sitagliptin', '100', 'OD', 1, 30], ['Rosuvastatin', '10', 'HS', 1, 30], ['Metformin', '1000', 'BD after food', 2, 30]]),
  rx('rx-15', 'Anaemia', [['Ferrous sulphate', '200', '1-0-1', 2, 30], ['Folic acid', '5', '1-0-0', 1, 30]]),
  // Part of the writing cannot be read, so the app must not fill it in
  rx('unclear-01', 'Fever', [['Paracetamol', '500', '1-0-1', 2, 3]], { unclear: 'Tab Am####### [illegible] mg 1-0-0 x 5 days' }),
  rx('unclear-02', 'Hypertension', [['Amlodipine', '5', '1-0-0', 1, 30]], { unclear: 'Tab Met###### [smudged] mg BD x 30 days' }),
  rx('unclear-03', 'Infection', [['Pantoprazole', '40', '1-0-0', 1, 5]], { unclear: 'Cap ####cillin [illegible] x 7 days' }),

  rx('discharge-01', 'Type 2 diabetes, hypertension', [['Metformin', '500', '1-0-1', 2, 30], ['Ramipril', '5', '1-0-0', 1, 30]], { type: 'discharge_summary' }),
  rx('discharge-02', 'Dengue fever, recovered', [['Paracetamol', '650', 'TDS', 3, 3]], { type: 'discharge_summary' }),
  rx('discharge-03', 'Pneumonia', [['Amoxicillin', '500', 'TDS', 3, 5], ['Ambroxol', '30', 'BD', 2, 5]], { type: 'discharge_summary' }),
  rx('discharge-04', 'Heart attack, stent placed', [['Aspirin', '75', 'OD', 1, 30], ['Clopidogrel', '75', 'OD', 1, 30], ['Atorvastatin', '40', 'HS', 1, 30]], { type: 'discharge_summary' }),

  { id: 'scan-01', type: 'radiology', text: 'CHEST X-RAY PA VIEW. Both lung fields are clear. Heart size is normal. No pleural effusion. Impression: normal study.', normal: true },
  { id: 'scan-02', type: 'radiology', text: 'ULTRASOUND ABDOMEN. Gall bladder shows a 9 mm calculus. Liver, spleen and kidneys are normal. Impression: cholelithiasis.', normal: false },
  { id: 'scan-03', type: 'pathology', text: 'HISTOPATHOLOGY REPORT. Specimen: skin lesion, left arm. Microscopy: benign intradermal naevus. No evidence of malignancy.', normal: true },
  { id: 'scan-04', type: 'radiology', text: 'X-RAY RIGHT WRIST. Undisplaced fracture of the distal radius. Joint spaces are maintained.', normal: false },
];

const range = (low, high) => {
  if (typeof low === 'string') return low;
  if (low === null) return `< ${high}`;
  if (high === null) return `> ${low}`;
  return `${low} - ${high}`;
};

export function isNormal([, , value, , low, high]) {
  if (typeof low === 'string') return value === low;
  if (low === null) return value < high;
  if (high === null) return value > low;
  return value >= low && value <= high;
}

export function asText(report) {
  if (report.text) return report.text;
  if (report.rows) {
    const rows = report.rows.map(([name, , value, unit, low, high]) => `${name}: ${value} ${unit} (Ref: ${range(low, high)})`);
    return ['SAMPLE LAB REPORT', ...rows].join('\n');
  }
  const unit = (dose) => (/[a-z]/.test(dose) ? dose : `${dose} mg`);
  const lines = report.medicines.map(([name, dose, how, , days]) => `Tab ${name} ${unit(dose)} ${how} x ${days} days`);
  if (report.unclear) lines.push(report.unclear);
  const title = report.type === 'discharge_summary' ? 'SAMPLE DISCHARGE SUMMARY' : 'SAMPLE PRESCRIPTION';
  return [title, `Diagnosis: ${report.diagnosis}`, ...lines].join('\n');
}
