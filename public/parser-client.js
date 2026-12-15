/**
 * Client-side multi-format CV parser (PDF via PDF.js, DOCX via Mammoth.js, TXT, RTF),
 * Pharmaceutical domain taxonomy, and objective suitability scoring engine.
 */

window.CVEngine = (function () {
  const PHARMA_SKILL_GROUPS = [
    {
      category: "Pharma Degrees & Qualifications",
      skills: [
        "B.Pharm", "M.Pharm", "D.Pharm", "Pharm.D", "B.Sc", "M.Sc",
        "Analytical Chemistry", "Organic Chemistry", "Pharmaceutics",
        "Pharmacology", "Microbiology", "Biotechnology", "Biochemistry", "MBA"
      ],
    },
    {
      category: "QA & Regulatory Compliance",
      skills: [
        "QA", "Quality Assurance", "cGMP", "GMP", "GLP", "GDP", "SOP", "CAPA",
        "Deviation Management", "Change Control", "OOS", "OOT", "QMS",
        "Internal Audit", "Vendor Audit", "Process Validation", "Cleaning Validation",
        "Equipment Qualification", "Data Integrity", "21 CFR Part 11", "ICH Guidelines",
        "BMR", "BPR", "Line Clearance", "USFDA", "WHO-GMP", "MHRA", "CDSCO"
      ],
    },
    {
      category: "QC & Analytical Lab",
      skills: [
        "QC", "Quality Control", "HPLC", "UPLC", "GC", "GC-MS", "LC-MS",
        "UV-Vis", "FTIR", "Dissolution", "Disintegration", "Karl Fischer",
        "Titration", "Stability Studies", "Method Validation", "Method Transfer",
        "Wet Chemistry", "Sterility Testing", "BET", "Environmental Monitoring",
        "LIMS", "CoA", "Raw Material Testing"
      ],
    },
    {
      category: "Production & F&D / R&D",
      skills: [
        "Pharmaceutical Manufacturing", "Formulation Development", "F&D", "R&D",
        "Granulation", "RMG", "FBD", "Tablet Compression", "Film Coating",
        "Capsule Filling", "Liquid Orals", "Ointments", "Sterile Manufacturing",
        "Injectables", "Lyophilization", "Blister Packing", "Scale-Up",
        "Technology Transfer", "Excipients"
      ],
    },
    {
      category: "Regulatory, PV, Sales & ERP",
      skills: [
        "Regulatory Affairs", "Dossier Preparation", "CTD", "eCTD", "ACTD", "DMF",
        "Artwork Review", "Pharmacovigilance", "ICSR", "MedDRA", "PSUR",
        "Clinical Trials", "GCP", "Pharma Sales", "Medical Representative",
        "Medical Detailing", "Doctor Calls", "KOL Management", "Territory Management",
        "Secondary Sales", "Stockist Management", "Product Management",
        "Supply Chain", "Cold Chain", "Warehouse Management", "SAP", "SAP QM",
        "SAP PP", "SAP MM", "ERP", "MIS Reporting", "Excel"
      ],
    },
  ];

  const GENERAL_SKILLS = [
    "Python", "SQL", "Power BI", "Tableau", "Data Analysis", "Project Management",
    "Team Management", "Leadership", "Communication", "Documentation", "MS Office"
  ];

  const KNOWN_SKILLS = Array.from(
    new Set([
      ...PHARMA_SKILL_GROUPS.flatMap((g) => g.skills),
      ...GENERAL_SKILLS,
    ])
  );

  const HEADER_SKIP_WORDS = new Set([
    "resume", "curriculum vitae", "cv", "profile", "bio", "biodata",
    "personal details", "contact", "contact information", "summary",
  ]);

  const DEGREE_PATTERNS = [
    /\bPharm\.?D\.?\b/i,
    /\bDoctor\s+of\s+Pharmacy\b/i,
    /\bM\.?Pharm(?:a)?\b/i,
    /\bMaster\s+of\s+Pharmacy\b/i,
    /\bB\.?Pharm(?:a)?\b/i,
    /\bBachelor\s+of\s+Pharmacy\b/i,
    /\bD\.?Pharm(?:a)?\b/i,
    /\bDiploma\s+in\s+Pharmacy\b/i,
    /\bPh\.?D\.?\b/i,
    /\bM\.?Sc\.?\b/i,
    /\bB\.?Sc\.?\b/i,
    /\bM\.?Tech\b/i,
    /\bB\.?Tech\b/i,
    /\bMBA\b/i,
    /\bMaster(?:'s)?\s+(?:of|in)\s+[A-Za-z &]+/i,
    /\bBachelor(?:'s)?\s+(?:of|in)\s+[A-Za-z &]+/i,
  ];

  function cleanExtractedText(text) {
    return String(text || "")
      .replace(/\u0000/g, "")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
      .replace(/[\uE000-\uF8FF]/g, " ")
      .replace(/[\uD800-\uDFFF]/g, "")
      .replace(/[\u2022\u25aa\u25cf\u25e6\u25b8\u25ba\u27a2]/g, "•")
      .split(/\r?\n/)
      .map((ln) => ln.replace(/[ \t]{2,}/g, " ").trim())
      .join("\n")
      .trim();
  }

  async function extractTextFromFile(file) {
    const name = file.name || "";
    const ext = name.includes(".") ? "." + name.split(".").pop().toLowerCase() : "";

    if (ext === ".pdf") {
      if (!window.pdfjsLib) {
        throw new Error("PDF.js library failed to load. Check internet connectivity.");
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pages = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        let lastY = null;
        let lineParts = [];
        const pageLines = [];

        for (const item of content.items) {
          const str = item.str || "";
          const y = item.transform ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            if (lineParts.length) pageLines.push(lineParts.join(" "));
            lineParts = [];
          }
          if (str.trim()) lineParts.push(str.trim());
          if (y !== null) lastY = y;
        }
        if (lineParts.length) pageLines.push(lineParts.join(" "));
        if (pageLines.length) pages.push(pageLines.join("\n"));
      }
      return cleanExtractedText(pages.join("\n"));
    }

    if (ext === ".docx") {
      if (!window.mammoth) {
        throw new Error("Mammoth DOCX library failed to load. Check internet connectivity.");
      }
      const arrayBuffer = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer });
      return cleanExtractedText(result.value || "");
    }

    if (ext === ".txt") {
      const txt = await file.text();
      return cleanExtractedText(txt);
    }

    if (ext === ".rtf") {
      const raw = await file.text();
      const stripped = raw
        .replace(/\\[a-z]+\d*\s?/gi, " ")
        .replace(/[{}]/g, " ")
        .replace(/\s+/g, " ");
      return cleanExtractedText(stripped);
    }

    throw new Error(`Unsupported file format '${ext}'. Supported: PDF, DOCX, TXT, RTF.`);
  }

  function extractEmail(text) {
    const m = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    return m ? m[0] : "";
  }

  function extractPhone(text) {
    const rx = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){1,3}\d{3,5}/g;
    let m;
    while ((m = rx.exec(text)) !== null) {
      const candidate = m[0].trim();
      if (/^(19|20)\d{2}\s*[-–—]\s*(19|20)\d{2}$/.test(candidate)) continue;
      const digits = candidate.replace(/\D/g, "");
      if (digits.length >= 10 && digits.length <= 15) return candidate;
    }
    return "";
  }

  function extractUrl(text, domain) {
    const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:https?:\/\/)?(?:www\.)?${escaped}\/[A-Za-z0-9._/-]+`, "i");
    const m = text.match(rx);
    if (!m) return "";
    let url = m[0].replace(/[.,;)]+$/, "");
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    return url;
  }

  function extractName(text, fallbackFilename) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines.slice(0, 8)) {
      const head = line.split(/[|•·]/)[0].trim();
      const lower = head.toLowerCase();
      if (!head || HEADER_SKIP_WORDS.has(lower)) continue;
      if (head.includes("@") || lower.includes("http") || /\d{4,}/.test(head)) continue;
      const words = head.split(/\s+/);
      if (
        words.length >= 1 &&
        words.length <= 4 &&
        words.every((w) => /^[A-Za-z.'-]+$/.test(w))
      ) {
        return head === head.toUpperCase()
          ? head.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
          : head;
      }
    }

    const stem = fallbackFilename
      .replace(/\.[^.]+$/, "")
      .replace(/[_\-]+/g, " ")
      .replace(
        /\b(resume|cv|final|updated|profile|qa|qc|production|officer|executive|analyst|chemist|pharma|regulatory)\b/gi,
        ""
      )
      .replace(/\s+/g, " ")
      .trim();

    return stem
      ? stem.replace(/\b\w/g, (c) => c.toUpperCase())
      : fallbackFilename.replace(/\.[^.]+$/, "");
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function extractSkills(text, extraSkills = []) {
    const vocab = [...KNOWN_SKILLS];
    const seen = new Set(vocab.map((s) => s.toLowerCase()));
    for (const s of extraSkills) {
      const clean = String(s || "").trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        vocab.push(clean);
        seen.add(clean.toLowerCase());
      }
    }

    const found = [];
    const foundLower = new Set();
    for (const skill of vocab) {
      const rx = new RegExp(`(?<![A-Za-z0-9])${escapeRegex(skill)}(?![A-Za-z0-9])`, "i");
      if (rx.test(text) && !foundLower.has(skill.toLowerCase())) {
        found.push(skill);
        foundLower.add(skill.toLowerCase());
      }
    }
    return found;
  }

  function extractExperienceYears(text) {
    const expRx =
      /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:[a-z]+\s+){0,3}experience/gi;
    const explicit = [];
    let m;
    while ((m = expRx.exec(text)) !== null) {
      const v = parseFloat(m[1]);
      if (v > 0 && v <= 45) explicit.push(v);
    }
    if (explicit.length) {
      return Math.round(Math.max(...explicit) * 10) / 10;
    }

    const currentYear = new Date().getFullYear();
    const rangeRx = /\b(19[89]\d|20[0-2]\d)\s*(?:[-–—]|to)\s*(present|current|now|19[89]\d|20[0-2]\d)\b/gi;
    const intervals = [];
    while ((m = rangeRx.exec(text)) !== null) {
      const startY = parseInt(m[1], 10);
      const endStr = m[2].toLowerCase();
      const endY =
        endStr === "present" || endStr === "current" || endStr === "now"
          ? currentYear
          : parseInt(endStr, 10);
      if (startY <= endY && endY <= currentYear && endY - startY <= 30) {
        intervals.push([startY, endY]);
      }
    }

    if (intervals.length) {
      intervals.sort((a, b) => a[0] - b[0]);
      const merged = [intervals[0]];
      for (let i = 1; i < intervals.length; i++) {
        const [s, e] = intervals[i];
        const last = merged[merged.length - 1];
        if (s <= last[1]) last[1] = Math.max(last[1], e);
        else merged.push([s, e]);
      }
      const total = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
      return Math.round(Math.min(total, 35) * 10) / 10;
    }
    return 0;
  }

  function extractEducation(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const found = [];
    for (const line of lines) {
      if (DEGREE_PATTERNS.some((rx) => rx.test(line))) {
        const cleaned = line.replace(/\s+/g, " ").slice(0, 140);
        if (!found.includes(cleaned)) found.push(cleaned);
        if (found.length >= 2) break;
      }
    }
    return found.length ? found.join(" | ") : "Not specified";
  }

  function extractSummary(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      if (/^(professional\s+)?(summary|objective|profile|about\s+me)[:\s]*$/i.test(lines[i])) {
        const snippet = [];
        for (const follow of lines.slice(i + 1, i + 5)) {
          if (/^(experience|work\s+experience|skills|education|projects|certifications)[:\s]*$/i.test(follow)) {
            break;
          }
          snippet.push(follow);
        }
        if (snippet.length) return snippet.join(" ").slice(0, 350);
      }
    }
    for (const line of lines.slice(1, 10)) {
      if (line.length >= 50 && !line.includes("@")) return line.slice(0, 350);
    }
    return "";
  }

  async function parseCvFile(file, extraSkills = []) {
    const rawText = await extractTextFromFile(file);
    if (!rawText) {
      throw new Error(
        "No readable text found. If this is a scanned image PDF, please upload a text-based PDF or DOCX."
      );
    }
    const ext = file.name.includes(".")
      ? file.name.split(".").pop().toUpperCase()
      : "FILE";

    return {
      full_name: extractName(rawText, file.name),
      email: extractEmail(rawText),
      phone: extractPhone(rawText),
      linkedin: extractUrl(rawText, "linkedin.com"),
      github: extractUrl(rawText, "github.com"),
      skills: extractSkills(rawText, extraSkills),
      experience_years: extractExperienceYears(rawText),
      education: extractEducation(rawText),
      summary: extractSummary(rawText),
      raw_text: rawText,
      file_name: file.name,
      file_type: ext,
    };
  }

  function containsTerm(text, skillsLower, term) {
    const t = String(term || "").trim();
    if (!t) return false;
    if (skillsLower.has(t.toLowerCase())) return true;
    const rx = new RegExp(`(?<![A-Za-z0-9])${escapeRegex(t)}(?![A-Za-z0-9])`, "i");
    return rx.test(text);
  }

  function evaluateCandidate(candidate, job) {
    if (!job) {
      return {
        ...candidate,
        match_score: 0,
        suitability_label: "No Criteria",
        matched_required: [],
        missing_required: [],
        matched_preferred: [],
        matched_keywords: [],
        experience_met: true,
        analysis_summary: "Add or click a Pharma criteria shortcut to rank candidates.",
      };
    }

    const rawText = candidate.raw_text || "";
    const skillsLower = new Set((candidate.skills || []).map((s) => s.toLowerCase()));
    const expYears = Number(candidate.experience_years || 0);

    const reqSkills = (job.required_skills || []).map((s) => s.trim()).filter(Boolean);
    const prefSkills = (job.preferred_skills || []).map((s) => s.trim()).filter(Boolean);
    const keywords = (job.keywords || []).map((k) => k.trim()).filter(Boolean);
    const minExp = Number(job.min_experience || 0);

    const matchedReq = reqSkills.filter((s) => containsTerm(rawText, skillsLower, s));
    const missingReq = reqSkills.filter((s) => !matchedReq.includes(s));
    const matchedPref = prefSkills.filter((s) => containsTerm(rawText, skillsLower, s));
    const matchedKw = keywords.filter((k) => containsTerm(rawText, skillsLower, k));

    const weights = {
      required: reqSkills.length ? 60 : 0,
      preferred: prefSkills.length ? 15 : 0,
      experience: minExp > 0 ? 15 : 0,
      keywords: keywords.length ? 10 : 0,
    };
    const totalWeight =
      weights.required + weights.preferred + weights.experience + weights.keywords;

    let score = 100;
    if (totalWeight > 0) {
      let earned = 0;
      if (reqSkills.length) earned += weights.required * (matchedReq.length / reqSkills.length);
      if (prefSkills.length) earned += weights.preferred * (matchedPref.length / prefSkills.length);
      if (minExp > 0) earned += weights.experience * Math.min(expYears / minExp, 1.0);
      if (keywords.length) earned += weights.keywords * (matchedKw.length / keywords.length);
      score = Math.round((earned / totalWeight) * 100);
    }

    const experienceMet = expYears >= minExp;
    let label = "Low Match";
    if (score >= 75) label = "Best Suitable";
    else if (score >= 55) label = "Good Fit";
    else if (score >= 35) label = "Moderate Fit";

    const parts = [];
    if (reqSkills.length) parts.push(`Matched ${matchedReq.length}/${reqSkills.length} required skills`);
    if (minExp > 0) {
      parts.push(
        experienceMet
          ? `meets ${minExp}+ yrs experience (${expYears} yrs)`
          : `${expYears} yrs exp (target: ${minExp}+ yrs)`
      );
    }
    if (matchedPref.length) parts.push(`+${matchedPref.length} preferred skill(s)`);

    return {
      ...candidate,
      match_score: score,
      suitability_label: label,
      matched_required: matchedReq,
      missing_required: missingReq,
      matched_preferred: matchedPref,
      matched_keywords: matchedKw,
      experience_met: experienceMet,
      analysis_summary: parts.length ? parts.join("; ") : "Evaluated against company profile.",
    };
  }

  return {
    PHARMA_SKILL_GROUPS,
    cleanExtractedText,
    parseCvFile,
    evaluateCandidate,
  };
})();
