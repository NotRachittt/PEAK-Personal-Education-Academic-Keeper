export const GRADE_SCALE = [
  { grade: "O", points: 10, minPct: 80 },
  { grade: "A", points: 9, minPct: 75 },
  { grade: "B", points: 8, minPct: 70 },
  { grade: "C", points: 7, minPct: 60 },
  { grade: "D", points: 6, minPct: 50 },
  { grade: "E", points: 5, minPct: 45 },
  { grade: "P", points: 4, minPct: 40 },
  { grade: "F", points: 0, minPct: 0 },
];

export const MDM_SEM4_OPTIONS = [
  { code: "MDMCS02", name: "Operating Systems & Computer Networks" },
  { code: "MDMRB02", name: "Machine Vision & Robotic Perception" },
  { code: "MDMBD02", name: "Financial Basics for Engineers" },
  { code: "MDMIE02", name: "Startup Planning & Development" },
  { code: "MDMBI02", name: "Algorithms & Data Structures in Bioinformatics" },
];

export const EXTC_SEM4_BASE = [
  { code: "PCET106T", name: "Mathematical Theory of Comm.", mode: "Theory", credits: 2, isaMax: 15, mseMax: 20, eseMax: 40, totalMax: 75 },
  { code: "PCET106P", name: "MTC Lab", mode: "Lab", credits: 1, isaMax: 25, mseMax: 0, eseMax: 25, totalMax: 50 },
  { code: "PCET109T", name: "Microcontrollers", mode: "Theory", credits: 2, isaMax: 15, mseMax: 20, eseMax: 40, totalMax: 75 },
  { code: "PCET109P", name: "Microcontrollers Lab", mode: "Lab", credits: 1, isaMax: 25, mseMax: 0, eseMax: 25, totalMax: 50 },
  { code: "PCET06T", name: "Integrated Circuits", mode: "Theory", credits: 2, isaMax: 15, mseMax: 20, eseMax: 40, totalMax: 75 },
  { code: "PCET06P", name: "Integrated Circuits Lab", mode: "Lab", credits: 1, isaMax: 25, mseMax: 0, eseMax: 25, totalMax: 50 },
  { code: "PCET02T", name: "Principles of Comm. Engg.", mode: "Theory", credits: 2, isaMax: 15, mseMax: 20, eseMax: 40, totalMax: 75 },
  { code: "PCET02P", name: "PCE Lab", mode: "Lab", credits: 1, isaMax: 25, mseMax: 0, eseMax: 25, totalMax: 50 },
  { code: "PCET100T", name: "Signals and Systems", mode: "Theory", credits: 2, isaMax: 15, mseMax: 20, eseMax: 40, totalMax: 75 },
  { code: "PCET100P", name: "Signals and Systems Lab", mode: "Lab", credits: 1, isaMax: 25, mseMax: 0, eseMax: 25, totalMax: 50 },
  { code: "PRJET45", name: "Mini Project 1 (Hardware)", mode: "Project", credits: 2, isaMax: 50, mseMax: 0, eseMax: 50, totalMax: 100 },
  { code: "CEP01", name: "Social Service Internship (CEP)", mode: "Project", credits: 2, isaMax: 50, mseMax: 0, eseMax: 50, totalMax: 100 },
];

export function buildSem4Subjects(mdmCode) {
  const mdm = MDM_SEM4_OPTIONS.find((m) => m.code === mdmCode) || MDM_SEM4_OPTIONS[0];
  const list = [
    ...EXTC_SEM4_BASE,
    { code: mdm.code, name: mdm.name, mode: "MDM", credits: 4, isaMax: 45, mseMax: 30, eseMax: 50, totalMax: 125 },
  ];
  return list.map((sub) => ({
    ...sub,
    mse1: "",
    mse2: "",
    isaDirect: "",
    ese: "",
  }));
}

export function calcSubjectStats(sub) {
  const m1 = sub.mse1 === "" ? null : Number(sub.mse1);
  const m2 = sub.mse2 === "" ? null : Number(sub.mse2);
  let mseFinal = 0;
  if (sub.mseMax > 0) {
    if (m1 !== null && m2 !== null) mseFinal = (m1 + m2) / 2;
    else if (m1 !== null) mseFinal = m1;
    else if (m2 !== null) mseFinal = m2;
  }

  const isaFinal = sub.isaDirect === "" ? 0 : Math.min(sub.isaMax, Number(sub.isaDirect));
  const internalTotal = Number((mseFinal + isaFinal).toFixed(2));
  const eseVal = sub.ese === "" ? null : Number(sub.ese);
  const grandTotal = eseVal !== null ? Number((internalTotal + eseVal).toFixed(2)) : internalTotal;
  const pct = (grandTotal / sub.totalMax) * 100;

  const gradeObj = GRADE_SCALE.find((g) => pct >= g.minPct) || GRADE_SCALE[GRADE_SCALE.length - 1];

  const needFor = (targetPct) => {
    const reqTotal = Math.ceil((targetPct / 100) * sub.totalMax);
    const reqEse = Math.ceil(reqTotal - internalTotal);
    if (reqEse <= 0) return 0;
    if (reqEse > sub.eseMax) return null; // impossible
    return reqEse;
  };

  return {
    mseFinal: Number(mseFinal.toFixed(2)),
    isaFinal,
    internalTotal,
    grandTotal,
    pct: Number(pct.toFixed(1)),
    grade: eseVal !== null ? gradeObj.grade : "-",
    points: eseVal !== null ? gradeObj.points : null,
    needForA: needFor(75), // 9 pointer
    needForO: needFor(80), // 10 pointer
  };
}