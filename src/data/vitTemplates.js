export const BRANCH_LIST = ["EXTC", "CMPN", "INFT", "EXCS", "BIOM"];

export function normalizeBranch(branch) {
  if (!branch) return "EXTC";
  const up = String(branch).toUpperCase();
  if (up === "IT") return "INFT";
  if (up === "ECS") return "EXCS";
  if (up === "BIOMED") return "BIOM";
  return BRANCH_LIST.includes(up) ? up : "EXTC";
}

// Helper constructors — Labs & Projects never have MSE
const th = (id, name, isaMax = 15, mseMax = 20, eseMax = 40) => ({
  code: id,
  name,
  mode: "Theory",
  isaMax,
  mseMax,
  eseMax,
  totalMax: isaMax + mseMax + eseMax,
  mse1: "",
  mse2: "",
  isaDirect: "",
  ese: "",
});

const th3 = (id, name) => th(id, name, 20, 30, 50);

const lab = (id, name, isaMax = 25, eseMax = 25) => ({
  code: id,
  name,
  mode: "Lab",
  isaMax,
  mseMax: 0,
  eseMax,
  totalMax: isaMax + eseMax,
  mse1: "",
  mse2: "",
  isaDirect: "",
  ese: "",
});

const proj = (id, name, isaMax = 50, eseMax = 50) => ({
  code: id,
  name,
  mode: "Project",
  isaMax,
  mseMax: 0,
  eseMax,
  totalMax: isaMax + eseMax,
  mse1: "",
  mse2: "",
  isaDirect: "",
  ese: "",
});

const CURRICULUM = {
  EXTC: {
    1: [
      th3("et1_m1", "Maths I"),
      th("et1_chem", "Chemistry"),
      lab("et1_cheml", "Chemistry Lab"),
      th("et1_em", "Mechanics"),
      lab("et1_eml", "Mechanics Lab"),
      th("et1_beee", "Basic Electrical & Electronics"),
      lab("et1_beeel", "BEEE Lab"),
      th("et1_sp", "Structured Programming"),
      lab("et1_spl", "Structured Prog. Lab"),
    ],
    2: [
      th3("et2_m2", "Maths II"),
      th("et2_phy", "Physics"),
      lab("et2_phyl", "Physics Lab"),
      th("et2_eg", "Engineering Graphics"),
      lab("et2_egl", "Graphics Lab"),
      th("et2_lc", "Logic Circuits"),
      lab("et2_lcl", "Logic Circuits Lab"),
      th("et2_oop", "Object Oriented Prog."),
      lab("et2_oopl", "OOP Lab"),
    ],
    3: [
      th3("et3_m3", "Maths III"),
      th("et3_cao", "Computer Arch. & Org."),
      lab("et3_caol", "CAO Lab"),
      th("et3_edc", "Electronic Devices & Circuits"),
      lab("et3_edcl", "EDC Lab"),
      th("et3_nttl", "Network Theory & Lines"),
      lab("et3_nttll", "NTTL Lab"),
     lab("et3_sbl1", "Skill Lab 1", 50, 0),
    ],
    4: [
      th("et4_mtc", "Math Theory of Comm."),
      lab("et4_mtcl", "MTC Lab"),
      th("et4_mc", "Microcontrollers"),
      lab("et4_mcl", "Microcontrollers Lab"),
      th("et4_ic", "Integrated Circuits"),
      lab("et4_icl", "Integrated Circuits Lab"),
      th("et4_pce", "Principles of Comm."),
      lab("et4_pcel", "PCE Lab"),
      th("et4_ss", "Signals & Systems"),
      lab("et4_ssl", "Signals & Systems Lab"),
      proj("et4_mp", "Mini Project (Hardware)", 50, 50),
    ],
    5: [
      th("et5_vlsi", "Basic VLSI"),
      lab("et5_vlsil", "Basic VLSI Lab"),
      th("et5_dc", "Digital Communication"),
      lab("et5_dcl", "Digital Comm. Lab"),
      th("et5_dsp", "Digital Signal Processing"),
      lab("et5_dspl", "DSP Lab"),
      th("et5_ema", "Electromagnetics & Antenna"),
      lab("et5_emal", "Antenna Lab"),
      th("et5_pe1", "Elective 1"),
      lab("et5_pe1l", "Elective 1 Lab"),
    ],
    6: [
      th("et6_mob", "Mobile Communication"),
      lab("et6_mobl", "Mobile Comm. Lab"),
      th("et6_rf", "RF & Microwave"),
      lab("et6_rfl", "RF & Microwave Lab"),
      th("et6_cn", "Computer Networks"),
      lab("et6_cnl", "Computer Networks Lab"),
      th("et6_pe2", "Elective 2"),
      lab("et6_pe2l", "Elective 2 Lab"),
      th("et6_pe3", "Elective 3"),
      lab("et6_pe3l", "Elective 3 Lab"),
      proj("et6_p1", "Project 1 (Synopsis)", 25, 50),
    ],
    7: [
      th("et7_oc", "Optical Communication"),
      lab("et7_ocl", "Optical Comm. Lab"),
      th("et7_pe4", "Elective 4"),
      lab("et7_pe4l", "Elective 4 Lab"),
      th("et7_pe5", "Elective 5"),
      lab("et7_pe5l", "Elective 5 Lab"),
      th("et7_pe6", "Elective 6"),
      lab("et7_pe6l", "Elective 6 Lab"),
      proj("et7_p2", "Final Project", 50, 75),
    ],
    8: [
      th3("et8_rm", "Research Methodology"),
      th("et8_oe", "Open Elective"),
      proj("et8_ojt", "Industry Internship", 300, 300),
    ],
  },

  CMPN: {
    1: [
      th3("cp1_m1", "Maths I"),
      th("cp1_eg", "Engineering Graphics"),
      lab("cp1_egl", "Graphics Lab"),
      th("cp1_chn", "Hardware & Networking"),
      lab("cp1_chnl", "Hardware & Net. Lab"),
      th("cp1_lc", "Logic Circuits"),
      lab("cp1_lcl", "Logic Circuits Lab"),
      th("cp1_sp", "Structured Programming"),
      lab("cp1_spl", "Structured Prog. Lab"),
    ],
    2: [
      th3("cp2_m2", "Maths II"),
      th("cp2_phy", "Physics"),
      lab("cp2_phyl", "Physics Lab"),
      th3("cp2_coa", "Computer Org. & Arch."),
      th("cp2_ds", "Data Structures"),
      lab("cp2_dsl", "Data Structures Lab"),
      th("cp2_oop", "Object Oriented Prog."),
      lab("cp2_oopl", "OOP Lab"),
    ],
    3: [
      th3("cp3_m3", "Maths III"),
      th("cp3_mp", "Microprocessor"),
      lab("cp3_mpl", "Microprocessor Lab"),
      th("cp3_aoa", "Analysis of Algorithms"),
      lab("cp3_aoal", "Algorithms Lab"),
      th("cp3_dbms", "Database Management"),
      lab("cp3_dbmsl", "DBMS Lab"),
    ],
    4: [
      th3("cp4_m4", "Maths IV"),
      th("cp4_cg", "Computer Graphics"),
      lab("cp4_cgl", "Computer Graphics Lab"),
      th("cp4_os", "Operating Systems"),
      lab("cp4_osl", "OS Lab"),
      lab("cp4_py", "Python Programming", 50, 25),
    ],
    5: [
      th("cp5_tcs", "Theory of Comp. Science", 20, 40, 40),
      th("cp5_cn", "Computer Networks"),
      lab("cp5_cnl", "Networks Lab"),
      th("cp5_ai", "Artificial Intelligence"),
      lab("cp5_ail", "AI Lab"),
      th("cp5_se", "Software Engineering"),
      lab("cp5_wdl", "Web Design Lab"),
      th("cp5_pe1", "Elective 1"),
      lab("cp5_pe1l", "Elective 1 Lab"),
    ],
    6: [
      th3("cp6_spcc", "System Prog. & Compilers"),
      th("cp6_ds", "Distributed Systems"),
      lab("cp6_dsl", "Distributed Sys. Lab"),
      th("cp6_ml", "Machine Learning"),
      lab("cp6_mll", "ML Lab"),
      lab("cp6_cc", "Cloud Computing Lab"),
      th("cp6_pe2", "Elective 2"),
      lab("cp6_pe2l", "Elective 2 Lab"),
      th("cp6_pe3", "Elective 3"),
      lab("cp6_pe3l", "Elective 3 Lab"),
      proj("cp6_spj", "Specialization Project", 25, 50),
      proj("cp6_p1", "Project 1 (Synopsis)", 25, 50),
    ],
    7: [
      lab("cp7_mv", "Machine Vision (Python)"),
      lab("cp7_r", "Programming with R"),
      lab("cp7_devops", "DevOps", 25, 50),
      th("cp7_pe4", "Elective 4"),
      lab("cp7_pe4l", "Elective 4 Lab"),
      th("cp7_pe5", "Elective 5"),
      lab("cp7_pe5l", "Elective 5 Lab"),
      th("cp7_pe6", "Elective 6"),
      lab("cp7_pe6l", "Elective 6 Lab"),
      proj("cp7_p2", "Final Project", 50, 75),
    ],
    8: [
      th3("cp8_rm", "Research Methodology"),
      th("cp8_oe", "Open Elective"),
      proj("cp8_ojt", "Industry Internship", 100, 100),
    ],
  },

  INFT: {
    1: [
      th3("it1_m1", "Maths I"),
      th("it1_phy", "Physics"),
      lab("it1_phyl", "Physics Lab"),
      th("it1_mp", "Microprocessor & Assembly"),
      lab("it1_mpl", "Microprocessor Lab"),
      th("it1_dlc", "Digital Logic Circuits"),
      lab("it1_dlcl", "Digital Logic Lab"),
      th("it1_sp", "Structured Programming"),
      lab("it1_spl", "Structured Prog. Lab"),
    ],
    2: [
      th3("it2_m2", "Maths II"),
      th("it2_eg", "Engineering Graphics"),
      lab("it2_egl", "Graphics Lab"),
      th3("it2_coa", "Computer Org. & Design"),
      th("it2_oop", "Object Oriented Prog."),
      lab("it2_oopl", "OOP Lab"),
    ],
    3: [
      th3("it3_m3", "Maths III"),
      th("it3_mc", "Microcontrollers"),
      lab("it3_mcl", "Microcontrollers Lab"),
      th("it3_java", "Advanced Java"),
      lab("it3_javal", "Advanced Java Lab"),
      th("it3_ds", "Data Structures"),
      lab("it3_dsl", "Data Structures Lab"),
    ],
    4: [
      th3("it4_m4", "Maths IV"),
      th("it4_os", "Operating Systems"),
      lab("it4_osl", "OS Lab"),
      th("it4_cn", "Computer Networks"),
      lab("it4_cnl", "Networks Lab"),
      th("it4_dbms", "Database Management"),
      lab("it4_dbmsl", "DBMS Lab"),
      th("it4_aoa", "Analysis of Algorithms"),
      lab("it4_aoal", "Algorithms Lab"),
      lab("it4_py", "Python Programming", 50, 25),
    ],
    5: [
      th("it5_dwm", "Data Warehousing & Mining"),
      lab("it5_dwml", "DWM Lab"),
      th("it5_at", "Automata Theory", 20, 40, 40),
      th("it5_se", "Software Engineering"),
      lab("it5_wdl", "Web Dev Lab"),
      th("it5_cg", "Computer Graphics"),
      lab("it5_cgl", "Computer Graphics Lab"),
      th("it5_pe1", "Elective 1"),
      lab("it5_pe1l", "Elective 1 Lab"),
      proj("it5_spj", "Specialization Project", 25, 50),
    ],
    6: [
      th("it6_cc", "Cloud Computing"),
      lab("it6_ccl", "Cloud Computing Lab"),
      th("it6_ml", "Machine Learning"),
      lab("it6_mll", "ML Lab"),
      lab("it6_devops", "DevOps Lab", 50, 25),
      th("it6_pe2", "Elective 2"),
      lab("it6_pe2l", "Elective 2 Lab"),
      th("it6_pe3", "Elective 3"),
      lab("it6_pe3l", "Elective 3 Lab"),
      proj("it6_p1", "Project 1 (Synopsis)", 50, 50),
    ],
    7: [
      th("it7_dc", "Distributed Computing"),
      lab("it7_dcl", "Distributed Comp. Lab"),
      th("it7_pe4", "Elective 4"),
      lab("it7_pe4l", "Elective 4 Lab"),
      th("it7_pe5", "Elective 5"),
      lab("it7_pe5l", "Elective 5 Lab"),
      th("it7_pe6", "Elective 6"),
      lab("it7_pe6l", "Elective 6 Lab"),
      proj("it7_p2", "Final Project", 75, 50),
    ],
    8: [
      th3("it8_rm", "Research Methodology"),
      proj("it8_ojt", "Industry Internship", 100, 100),
    ],
  },

  EXCS: {
    1: [
      th3("ec1_m1", "Maths I"),
      th("ec1_phy", "Physics"),
      lab("ec1_phyl", "Physics Lab"),
      th("ec1_dlc", "Digital Logic Circuits"),
      lab("ec1_dlcl", "Digital Logic Lab"),
      th("ec1_em", "Mechanics"),
      lab("ec1_eml", "Mechanics Lab"),
      th("ec1_sp", "Structured Programming"),
      lab("ec1_spl", "Structured Prog. Lab"),
    ],
    2: [
      th3("ec2_m2", "Maths II"),
      th("ec2_chem", "Chemistry"),
      lab("ec2_cheml", "Chemistry Lab"),
      th("ec2_eg", "Engineering Graphics"),
      lab("ec2_egl", "Graphics Lab"),
      th("ec2_oop", "Object Oriented Prog."),
      lab("ec2_oopl", "OOP Lab"),
    ],
    3: [
      th3("ec3_m3", "Maths III"),
      th("ec3_edc", "Electronic Devices & Circuits"),
      lab("ec3_edcl", "EDC Lab"),
      th("ec3_eca", "Electrical Circuit Analysis"),
      lab("ec3_ecal", "ECA Lab"),
      th("ec3_ds", "Data Structures"),
      lab("ec3_dsl", "Data Structures Lab"),
      th("ec3_py", "Python Programming"),
      lab("ec3_pyl", "Python Lab"),
    ],
    4: [
      th3("ec4_m4", "Maths IV"),
      th("ec4_coa", "Computer Org. & Arch."),
      lab("ec4_coal", "COA Lab"),
      th("ec4_cs", "Control Systems"),
      lab("ec4_csl", "Control Systems Lab"),
      th("ec4_ss", "Signals & Systems"),
      lab("ec4_ssl", "Signals & Systems Lab"),
      th("ec4_dbms", "Database Management"),
      lab("ec4_dbmsl", "DBMS Lab"),
    ],
    5: [
      th("ec5_vlsi", "Basic VLSI"),
      lab("ec5_vlsil", "Basic VLSI Lab"),
      th("ec5_wt", "Web Technology"),
      lab("ec5_wtl", "Web Tech Lab"),
      th("ec5_mc", "Microcontrollers"),
      lab("ec5_mcl", "Microcontrollers Lab"),
      th("ec5_aoa", "Analysis of Algorithms"),
      lab("ec5_aoal", "Algorithms Lab"),
      th("ec5_pe1", "Elective 1"),
      lab("ec5_pe1l", "Elective 1 Lab"),
      proj("ec5_mp", "Mini Project", 25, 50),
    ],
    6: [
      th("ec6_os", "Operating Systems"),
      lab("ec6_osl", "OS Lab"),
      th("ec6_tcs", "Theory of Comp. Science", 20, 40, 40),
      th("ec6_adc", "Analog & Digital Comm."),
      lab("ec6_adcl", "ADC Lab"),
      th("ec6_pe2", "Elective 2"),
      lab("ec6_pe2l", "Elective 2 Lab"),
      th("ec6_pe3", "Elective 3"),
      lab("ec6_pe3l", "Elective 3 Lab"),
      proj("ec6_p1", "Project 1 (Synopsis)", 25, 50),
    ],
    7: [
      th("ec7_cn", "Computer Networks"),
      lab("ec7_cnl", "Networks Lab"),
      th("ec7_dip", "Digital Image Processing"),
      lab("ec7_dipl", "DIP Lab"),
      th("ec7_pe4", "Elective 4"),
      lab("ec7_pe4l", "Elective 4 Lab"),
      th("ec7_pe5", "Elective 5"),
      lab("ec7_pe5l", "Elective 5 Lab"),
      th("ec7_pe6", "Elective 6"),
      lab("ec7_pe6l", "Elective 6 Lab"),
      proj("ec7_p2", "Final Project", 50, 75),
    ],
    8: [
      th3("ec8_rm", "Research Methodology"),
      proj("ec8_ojt", "Industry Internship", 300, 300),
    ],
  },

  BIOM: {
    1: [
      th3("bm1_m1", "Maths I"),
      th("bm1_em", "Mechanics"),
      lab("bm1_eml", "Mechanics Lab"),
      th("bm1_beee", "Basic Electrical & Electronics"),
      lab("bm1_beeel", "BEEE Lab"),
      th("bm1_phy", "Biomedical Physics"),
      lab("bm1_phyl", "Biomed Physics Lab"),
      th("bm1_sp", "Structured Programming"),
      lab("bm1_spl", "Structured Prog. Lab"),
    ],
    2: [
      th3("bm2_m2", "Maths II"),
      th("bm2_chem", "Chemistry"),
      lab("bm2_cheml", "Chemistry Lab"),
      th("bm2_eg", "Engineering Graphics"),
      lab("bm2_egl", "Graphics Lab"),
      th("bm2_oop", "Object Oriented Prog."),
      lab("bm2_oopl", "OOP Lab"),
    ],
    3: [
      th3("bm3_m3", "Maths III"),
      th("bm3_edc", "Electronic Devices & Circuits"),
      lab("bm3_edcl", "EDC Lab"),
      th("bm3_hap", "Human Anatomy & Physiology"),
      lab("bm3_hapl", "Anatomy Lab"),
      th("bm3_btc", "Biomed Transducers & Control"),
      lab("bm3_btcl", "Transducers Lab"),
      th("bm3_py", "Python Programming"),
      lab("bm3_pyl", "Python Lab"),
    ],
    4: [
      th3("bm4_m4", "Maths IV"),
      th("bm4_dld", "Digital Logic Design"),
      lab("bm4_dldl", "Digital Logic Lab"),
      th("bm4_scs", "Signals & Control Systems"),
      lab("bm4_scsl", "Signals & Control Lab"),
      th("bm4_ace", "Analytical & Clinical Equip."),
      lab("bm4_acel", "Clinical Equip. Lab"),
      th("bm4_lic", "Linear Integrated Circuits"),
      lab("bm4_licl", "LIC Lab"),
    ],
    5: [
      th("bm5_dme", "Diagnostic & Monitoring"),
      lab("bm5_dmel", "Diagnostic Lab"),
      th("bm5_mpmc", "Microprocessors & Controllers"),
      lab("bm5_mpmcl", "Microprocessors Lab"),
      th("bm5_bdsp", "Biomedical DSP"),
      lab("bm5_bdspl", "Biomedical DSP Lab"),
      th("bm5_mie", "Medical Imaging Equip."),
      lab("bm5_miel", "Medical Imaging Lab"),
      th("bm5_pe1", "Elective 1"),
      lab("bm5_pe1l", "Elective 1 Lab"),
      proj("bm5_mp", "Mini Project", 25, 50),
    ],
    6: [
      th("bm6_cce", "Critical Care Equipment"),
      lab("bm6_ccel", "Critical Care Lab"),
      th("bm6_dip", "Digital Image Processing"),
      lab("bm6_dipl", "DIP Lab"),
      th("bm6_bpo", "Biomechanics & Prosthetics"),
      th("bm6_mat", "Biomaterials"),
      th("bm6_pe2", "Elective 2"),
      lab("bm6_pe2l", "Elective 2 Lab"),
      th("bm6_pe3", "Elective 3"),
      lab("bm6_pe3l", "Elective 3 Lab"),
      proj("bm6_p1", "Project Synopsis", 25, 50),
    ],
    7: [
      th("bm7_hm", "Hospital Management"),
      th3("bm7_rm", "Research Methodology"),
      th("bm7_oe", "Open Elective"),
      th("bm7_pe4", "Elective 4"),
      lab("bm7_pe4l", "Elective 4 Lab"),
      th("bm7_pe5", "Elective 5"),
      lab("bm7_pe5l", "Elective 5 Lab"),
      th("bm7_pe6", "Elective 6"),
      lab("bm7_pe6l", "Elective 6 Lab"),
      proj("bm7_p2", "Final Project", 50, 50),
    ],
    8: [proj("bm8_ojt", "Industry Internship", 175, 150)],
  },
};

export function buildBranchSemSubjects(branch, semNum) {
  const bKey = normalizeBranch(branch);
  const sNum = Number(semNum) || 1;
  return (CURRICULUM[bKey]?.[sNum] || []).map((s) => ({ ...s }));
}

export function buildSem4Subjects() {
  return buildBranchSemSubjects("EXTC", 4);
}

export function getSubjectCredits(sub) {
  if (Number(sub?.credits) > 0) return Number(sub.credits);
  const total = Number(sub?.totalMax) || 0;
  if (sub?.mode === "Lab") return 1;
  if (sub?.mode === "Project") return total >= 200 ? 6 : 2;
  return total >= 100 ? 3 : 2;
}

export function calcSubjectStats(sub) {
  const hasMse = Number(sub.mseMax) > 0;
  const m1 = sub.mse1 !== "" && sub.mse1 !== undefined ? Number(sub.mse1) : null;
  const m2 = sub.mse2 !== "" && sub.mse2 !== undefined ? Number(sub.mse2) : null;

  let mseFinal = 0;
  if (hasMse) {
    if (m1 !== null && m2 !== null) mseFinal = Math.round(((m1 + m2) / 2) * 10) / 10;
    else if (m1 !== null) mseFinal = m1;
    else if (m2 !== null) mseFinal = m2;
  }

  const isa =
    sub.isaDirect !== "" && sub.isaDirect !== undefined ? Number(sub.isaDirect) : 0;
  const ese = sub.ese !== "" && sub.ese !== undefined ? Number(sub.ese) : 0;

  const internalTotal = Math.round((isa + mseFinal) * 10) / 10;
  const grandTotal = Math.round((internalTotal + ese) * 10) / 10;
  const totalMax = Number(sub.totalMax) || 100;
  const pct = totalMax > 0 ? Math.round((grandTotal / totalMax) * 1000) / 10 : 0;

  const isGraded =
    sub.eseMax > 0
      ? sub.ese !== "" && sub.ese !== undefined
      : sub.isaDirect !== "" && sub.isaDirect !== undefined;

  let grade = "-";
  let points = null;

  if (isGraded) {
    if (pct >= 80) {
      grade = "O";
      points = 10;
    } else if (pct >= 75) {
      grade = "A";
      points = 9;
    } else if (pct >= 70) {
      grade = "B";
      points = 8;
    } else if (pct >= 60) {
      grade = "C";
      points = 7;
    } else if (pct >= 50) {
      grade = "D";
      points = 6;
    } else if (pct >= 45) {
      grade = "E";
      points = 5;
    } else if (pct >= 40) {
      grade = "P";
      points = 4;
    } else {
      grade = "F";
      points = 0;
    }
  }

  const rawNeedA = Math.ceil(0.75 * totalMax - internalTotal);
  const rawNeedO = Math.ceil(0.8 * totalMax - internalTotal);

  const needForA =
    sub.eseMax <= 0 ? null : rawNeedA > sub.eseMax ? null : Math.max(0, rawNeedA);
  const needForO =
    sub.eseMax <= 0 ? null : rawNeedO > sub.eseMax ? null : Math.max(0, rawNeedO);

  return {
    mseFinal,
    internalTotal,
    grandTotal,
    pct,
    grade,
    points,
    needForA,
    needForO,
  };
}


export const ASSIGNMENT_COUNT = 11;
export const BEST_ASSIGNMENT_COUNT = 10;
export const ASSIGNMENT_MAX_SCORE = 10;

export function normalizeAssignments(list) {
  return Array.from({ length: ASSIGNMENT_COUNT }, (_, idx) => {
    const item = Array.isArray(list) ? list[idx] : null;
    const status =
      item?.status === "done" || item?.status === "given" ? item.status : "none";
    const score =
      item?.score !== undefined && item?.score !== null && item?.score !== ""
        ? String(item.score)
        : "";
    return { status, score };
  });
}

export function calcAssignmentStats(assignments, isaMax = 15) {
  const items = normalizeAssignments(assignments);
  const doneEntries = [];
  let givenCount = 0;

  items.forEach((item, index) => {
    if (item.status === "given") {
      givenCount += 1;
    } else if (item.status === "done") {
      const parsed =
        item.score !== "" && !isNaN(Number(item.score))
          ? Math.min(ASSIGNMENT_MAX_SCORE, Math.max(0, Number(item.score)))
          : ASSIGNMENT_MAX_SCORE;
      doneEntries.push({ index, score: parsed });
    }
  });

  const doneCount = doneEntries.length;
  let droppedIndex = null;
  let counted = doneEntries;

  if (doneCount > BEST_ASSIGNMENT_COUNT) {
    let minEntry = doneEntries[0];
    for (let i = 1; i < doneEntries.length; i += 1) {
      if (doneEntries[i].score <= minEntry.score) {
        minEntry = doneEntries[i];
      }
    }
    droppedIndex = minEntry.index;
    counted = doneEntries.filter((e) => e.index !== droppedIndex);
  }

  const bestSum =
    Math.round(counted.reduce((acc, e) => acc + e.score, 0) * 10) / 10;
  const maxBestSum = BEST_ASSIGNMENT_COUNT * ASSIGNMENT_MAX_SCORE;
  const scaledIsa =
    doneCount > 0 && Number(isaMax) > 0
      ? Math.round((bestSum / maxBestSum) * Number(isaMax) * 10) / 10
      : null;

  const paceIsa =
    doneCount > 0 && doneCount < BEST_ASSIGNMENT_COUNT && Number(isaMax) > 0
      ? Math.round(
          (bestSum / (doneCount * ASSIGNMENT_MAX_SCORE)) * Number(isaMax) * 10
        ) / 10
      : null;

  return {
    items,
    doneCount,
    givenCount,
    droppedIndex,
    bestSum,
    maxBestSum,
    scaledIsa,
    paceIsa,
  };
}