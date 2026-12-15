/**
 * Cloudflare Workers & Pages Functions API for the Pharma CV Hiring & Screening Portal.
 * Stores job profiles, saved criteria shortcuts, and candidate records in Cloudflare D1 (`env.DB`),
 * while reporting `d1: false` if deployed without D1 so the frontend falls back to localStorage.
 */

const PHARMA_DEFAULT_SHORTCUTS = [
  {
    name: "QA Officer / Executive",
    title: "QA Officer / Executive (Quality Assurance)",
    department: "Quality Assurance",
    required_skills: ["QA", "cGMP", "SOP", "CAPA", "Deviation Management", "B.Pharm"],
    preferred_skills: ["Process Validation", "Change Control", "QMS", "Internal Audit", "BMR", "M.Pharm"],
    min_experience: 2.0,
    keywords: ["Quality Assurance", "Compliance", "USFDA", "WHO-GMP"],
    description: "Ensure shop-floor cGMP compliance, BMR/BPR review, CAPA, deviation handling, and process validation.",
  },
  {
    name: "QC Chemist (HPLC / Lab)",
    title: "QC Chemist / Analyst (HPLC & Analytical Lab)",
    department: "Quality Control",
    required_skills: ["QC", "HPLC", "Dissolution", "Wet Chemistry", "GLP"],
    preferred_skills: ["GC", "UV-Vis", "Karl Fischer", "Stability Studies", "Method Validation", "OOS", "LIMS"],
    min_experience: 1.5,
    keywords: ["B.Sc", "M.Sc", "B.Pharm", "Analytical", "CoA"],
    description: "Conduct raw material, finished product, and stability sample analysis using HPLC, GC, and Dissolution under GLP.",
  },
  {
    name: "Production / Mfg Officer",
    title: "Production / Manufacturing Officer (Solid Orals)",
    department: "Production",
    required_skills: ["cGMP", "Granulation", "Tablet Compression", "BMR", "Line Clearance"],
    preferred_skills: ["Film Coating", "Capsule Filling", "FBD", "RMG", "SOP", "SAP PP"],
    min_experience: 2.0,
    keywords: ["B.Pharm", "M.Pharm", "Pharmaceutical Manufacturing", "Batch"],
    description: "Supervise tablet/capsule manufacturing operations including granulation, compression, coating, and online BMR entries.",
  },
  {
    name: "Regulatory Affairs (RA)",
    title: "Regulatory Affairs (RA) Executive",
    department: "Regulatory Affairs",
    required_skills: ["Regulatory Affairs", "Dossier Preparation", "CTD", "CDSCO", "M.Pharm"],
    preferred_skills: ["eCTD", "WHO-GMP", "USFDA", "MHRA", "DMF", "Stability Studies", "Artwork Review"],
    min_experience: 2.0,
    keywords: ["B.Pharm", "Registration", "Submission", "Guidelines"],
    description: "Compile CTD/eCTD dossiers, manage CDSCO/WHO-GMP/MHRA registrations, post-approval variations, and artwork compliance.",
  },
  {
    name: "F&D / R&D Scientist",
    title: "Formulation & Development (F&D / R&D) Scientist",
    department: "R&D / Formulation",
    required_skills: ["Formulation Development", "F&D", "M.Pharm", "Dissolution", "Stability Studies"],
    preferred_skills: ["Scale-Up", "Technology Transfer", "ICH Guidelines", "Excipients", "HPLC"],
    min_experience: 2.0,
    keywords: ["R&D", "Solid Orals", "Tablets", "Capsules", "Prototype"],
    description: "Develop stable generic/novel pharmaceutical formulations, conduct lab trials, stability studies, and plant scale-up.",
  },
  {
    name: "Pharma Sales / MR",
    title: "Medical Representative (MR) / Area Sales Manager",
    department: "Pharma Sales & Marketing",
    required_skills: ["Pharma Sales", "Medical Detailing", "Doctor Calls", "Territory Management", "Secondary Sales"],
    preferred_skills: ["Stockist Management", "KOL Management", "Product Management", "B.Pharm", "D.Pharm"],
    min_experience: 1.0,
    keywords: ["Target Achievement", "Chemist", "Distributor", "Rx"],
    description: "Promote pharmaceutical brands to doctors and hospitals, manage stockists, and achieve monthly secondary sales targets.",
  },
];

function sanitizeForD1(str, maxLen = 35000) {
  return String(str || "")
    .replace(/\u0000/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/[\uE000-\uF8FF]/g, " ")
    .replace(/[\uD800-\uDFFF]/g, "")
    .slice(0, maxLen)
    .trim();
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function deserializeJob(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    department: row.department || "",
    required_skills: JSON.parse(row.required_skills || "[]"),
    preferred_skills: JSON.parse(row.preferred_skills || "[]"),
    min_experience: Number(row.min_experience || 0),
    keywords: JSON.parse(row.keywords || "[]"),
    description: row.description || "",
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
  };
}

function deserializeShortcut(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    department: row.department || "",
    required_skills: JSON.parse(row.required_skills || "[]"),
    preferred_skills: JSON.parse(row.preferred_skills || "[]"),
    min_experience: Number(row.min_experience || 0),
    keywords: JSON.parse(row.keywords || "[]"),
    description: row.description || "",
    is_builtin: Boolean(row.is_builtin),
    created_at: row.created_at,
  };
}

function deserializeCandidate(row, includeRaw = true) {
  if (!row) return null;
  let history = [];
  try {
    history = JSON.parse(row.appearance_history || "[]");
  } catch {
    history = [];
  }
  if (!history.length && row.uploaded_at) {
    history = [
      {
        date: row.uploaded_at,
        file_name: row.file_name,
        event: "Initial application",
      },
    ];
  }
  const obj = {
    id: row.id,
    full_name: row.full_name,
    email: row.email || "",
    phone: row.phone || "",
    linkedin: row.linkedin || "",
    github: row.github || "",
    skills: JSON.parse(row.skills || "[]"),
    experience_years: Number(row.experience_years || 0),
    education: row.education || "",
    summary: row.summary || "",
    file_name: row.file_name,
    file_type: row.file_type,
    interview_status: row.interview_status || "Pending",
    is_selected: Boolean(row.is_selected),
    interview_notes: row.interview_notes || "",
    reappear_count: Number(row.reappear_count || 0),
    appearance_history: history,
    uploaded_at: row.uploaded_at,
    updated_at: row.updated_at,
  };
  if (includeRaw) {
    obj.raw_text = row.raw_text || "";
  }
  return obj;
}

let schemaReady = false;

async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS job_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        department TEXT DEFAULT '',
        required_skills TEXT NOT NULL DEFAULT '[]',
        preferred_skills TEXT NOT NULL DEFAULT '[]',
        min_experience REAL NOT NULL DEFAULT 0,
        keywords TEXT NOT NULL DEFAULT '[]',
        description TEXT DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS criteria_shortcuts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        department TEXT DEFAULT '',
        required_skills TEXT NOT NULL DEFAULT '[]',
        preferred_skills TEXT NOT NULL DEFAULT '[]',
        min_experience REAL NOT NULL DEFAULT 0,
        keywords TEXT NOT NULL DEFAULT '[]',
        description TEXT DEFAULT '',
        is_builtin INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS candidates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        linkedin TEXT DEFAULT '',
        github TEXT DEFAULT '',
        skills TEXT NOT NULL DEFAULT '[]',
        experience_years REAL NOT NULL DEFAULT 0,
        education TEXT DEFAULT '',
        summary TEXT DEFAULT '',
        raw_text TEXT DEFAULT '',
        file_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        interview_status TEXT NOT NULL DEFAULT 'Pending',
        is_selected INTEGER NOT NULL DEFAULT 0,
        interview_notes TEXT DEFAULT '',
        reappear_count INTEGER NOT NULL DEFAULT 0,
        appearance_history TEXT NOT NULL DEFAULT '[]',
        uploaded_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `),
  ]);

  try {
    const info = await db.prepare("PRAGMA table_info(candidates)").all();
    const existingCols = new Set((info.results || []).map((c) => c.name));
    if (existingCols.size > 0) {
      if (!existingCols.has("reappear_count")) {
        await db.prepare("ALTER TABLE candidates ADD COLUMN reappear_count INTEGER NOT NULL DEFAULT 0").run();
      }
      if (!existingCols.has("appearance_history")) {
        await db.prepare("ALTER TABLE candidates ADD COLUMN appearance_history TEXT NOT NULL DEFAULT '[]'").run();
      }
    }
  } catch {
    // Ignore PRAGMA errors if unsupported
  }

  const now = new Date().toISOString().slice(0, 19);

  // Seed default Pharma job_profiles if empty
  const countRow = await db.prepare("SELECT COUNT(*) AS cnt FROM job_profiles").first();
  if (!countRow || Number(countRow.cnt) === 0) {
    const stmts = PHARMA_DEFAULT_SHORTCUTS.map((p, idx) =>
      db
        .prepare(
          `INSERT INTO job_profiles (
            title, department, required_skills, preferred_skills,
            min_experience, keywords, description, is_active, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          p.title,
          p.department,
          JSON.stringify(p.required_skills),
          JSON.stringify(p.preferred_skills),
          p.min_experience,
          JSON.stringify(p.keywords),
          p.description,
          idx === 0 ? 1 : 0,
          now
        )
    );
    await db.batch(stmts);
  }

  // Seed default Pharma criteria_shortcuts if empty (so existing DBs also get Pharma shortcuts!)
  const shortcutCount = await db.prepare("SELECT COUNT(*) AS cnt FROM criteria_shortcuts").first();
  if (!shortcutCount || Number(shortcutCount.cnt) === 0) {
    const scStmts = PHARMA_DEFAULT_SHORTCUTS.map((p) =>
      db
        .prepare(
          `INSERT INTO criteria_shortcuts (
            name, title, department, required_skills, preferred_skills,
            min_experience, keywords, description, is_builtin, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(
          p.name,
          p.title,
          p.department,
          JSON.stringify(p.required_skills),
          JSON.stringify(p.preferred_skills),
          p.min_experience,
          JSON.stringify(p.keywords),
          p.description,
          now
        )
    );
    await db.batch(scStmts);
  }

  schemaReady = true;
}

function parseListField(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function containsTerm(text, skillsLower, term) {
  const t = String(term || "").trim();
  if (!t) return false;
  if (skillsLower.has(t.toLowerCase())) return true;
  const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i");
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
  const candSkills = candidate.skills || [];
  const skillsLower = new Set(candSkills.map((s) => s.toLowerCase()));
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

async function getJobProfile(db, jobId = null) {
  if (jobId) {
    const row = await db.prepare("SELECT * FROM job_profiles WHERE id = ?").bind(jobId).first();
    if (row) return deserializeJob(row);
  }
  let row = await db.prepare("SELECT * FROM job_profiles WHERE is_active = 1 LIMIT 1").first();
  if (!row) {
    row = await db.prepare("SELECT * FROM job_profiles ORDER BY id ASC LIMIT 1").first();
  }
  return deserializeJob(row);
}

export async function handleApiRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/health" && method === "GET") {
    return jsonResponse({ ok: true, d1: Boolean(env && env.DB) });
  }

  if (!env || !env.DB) {
    return jsonResponse({ error: "D1 database is not bound yet.", d1: false }, 503);
  }

  const db = env.DB;
  await ensureSchema(db);

  try {
    // ---------------- Criteria Shortcuts Endpoints ----------------
    if (path === "/api/shortcuts" && method === "GET") {
      const { results } = await db
        .prepare("SELECT * FROM criteria_shortcuts ORDER BY is_builtin ASC, id DESC")
        .all();
      return jsonResponse({ shortcuts: (results || []).map(deserializeShortcut) });
    }

    if (path === "/api/shortcuts" && method === "POST") {
      const body = await request.json();
      const name = sanitizeForD1(body.name || body.title || "", 80);
      const title = sanitizeForD1(body.title || body.name || "", 150);
      if (!name || !title) {
        return jsonResponse({ error: "Shortcut label and job title are required." }, 400);
      }

      const now = new Date().toISOString().slice(0, 19);
      const reqSkills = JSON.stringify(parseListField(body.required_skills));
      const prefSkills = JSON.stringify(parseListField(body.preferred_skills));
      const minExp = Number(body.min_experience || 0) || 0;
      const keywords = JSON.stringify(parseListField(body.keywords));
      const dept = sanitizeForD1(body.department, 100);
      const desc = sanitizeForD1(body.description, 500);

      // Update existing shortcut if same name exists, otherwise insert new
      const existing = await db
        .prepare("SELECT id FROM criteria_shortcuts WHERE LOWER(name) = LOWER(?) LIMIT 1")
        .bind(name)
        .first();

      let shortcutId;
      if (existing) {
        shortcutId = existing.id;
        await db
          .prepare(
            `UPDATE criteria_shortcuts
             SET name = ?, title = ?, department = ?, required_skills = ?, preferred_skills = ?,
                 min_experience = ?, keywords = ?, description = ?
             WHERE id = ?`
          )
          .bind(name, title, dept, reqSkills, prefSkills, minExp, keywords, desc, shortcutId)
          .run();
      } else {
        const ins = await db
          .prepare(
            `INSERT INTO criteria_shortcuts (
              name, title, department, required_skills, preferred_skills,
              min_experience, keywords, description, is_builtin, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
          )
          .bind(name, title, dept, reqSkills, prefSkills, minExp, keywords, desc, now)
          .run();
        shortcutId = ins && ins.meta ? ins.meta.last_row_id : null;
      }

      const row = shortcutId
        ? await db.prepare("SELECT * FROM criteria_shortcuts WHERE id = ?").bind(shortcutId).first()
        : await db.prepare("SELECT * FROM criteria_shortcuts ORDER BY id DESC LIMIT 1").first();

      return jsonResponse({ shortcut: deserializeShortcut(row) }, 201);
    }

    const shortcutApplyMatch = path.match(/^\/api\/shortcuts\/(\d+)\/apply$/);
    if (shortcutApplyMatch && method === "POST") {
      const scId = Number(shortcutApplyMatch[1]);
      const scRow = await db
        .prepare("SELECT * FROM criteria_shortcuts WHERE id = ?")
        .bind(scId)
        .first();
      if (!scRow) return jsonResponse({ error: "Shortcut not found." }, 404);
      const sc = deserializeShortcut(scRow);

      // Find existing job profile with matching title or create one, then set it active
      await db.prepare("UPDATE job_profiles SET is_active = 0").run();
      const existingJob = await db
        .prepare("SELECT id FROM job_profiles WHERE LOWER(title) = LOWER(?) LIMIT 1")
        .bind(sc.title)
        .first();

      let activeJobId;
      if (existingJob) {
        activeJobId = existingJob.id;
        await db
          .prepare(
            `UPDATE job_profiles
             SET department = ?, required_skills = ?, preferred_skills = ?,
                 min_experience = ?, keywords = ?, description = ?, is_active = 1
             WHERE id = ?`
          )
          .bind(
            sc.department,
            JSON.stringify(sc.required_skills),
            JSON.stringify(sc.preferred_skills),
            sc.min_experience,
            JSON.stringify(sc.keywords),
            sc.description,
            activeJobId
          )
          .run();
      } else {
        const now = new Date().toISOString().slice(0, 19);
        const ins = await db
          .prepare(
            `INSERT INTO job_profiles (
              title, department, required_skills, preferred_skills,
              min_experience, keywords, description, is_active, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
          )
          .bind(
            sc.title,
            sc.department,
            JSON.stringify(sc.required_skills),
            JSON.stringify(sc.preferred_skills),
            sc.min_experience,
            JSON.stringify(sc.keywords),
            sc.description,
            now
          )
          .run();
        activeJobId = ins && ins.meta ? ins.meta.last_row_id : null;
      }

      const activeJob = await getJobProfile(db, activeJobId);
      return jsonResponse({ job: activeJob, shortcut: sc });
    }

    const shortcutDelMatch = path.match(/^\/api\/shortcuts\/(\d+)$/);
    if (shortcutDelMatch && method === "DELETE") {
      const scId = Number(shortcutDelMatch[1]);
      const del = await db.prepare("DELETE FROM criteria_shortcuts WHERE id = ?").bind(scId).run();
      if (!del.meta.changes) return jsonResponse({ error: "Shortcut not found." }, 404);
      return jsonResponse({ deleted: true });
    }

    // ---------------- Jobs Endpoints ----------------
    if (path === "/api/jobs" && method === "GET") {
      const { results } = await db
        .prepare("SELECT * FROM job_profiles ORDER BY is_active DESC, id ASC")
        .all();
      return jsonResponse({ jobs: (results || []).map(deserializeJob) });
    }

    if (path === "/api/jobs" && method === "POST") {
      const body = await request.json();
      const title = sanitizeForD1(body.title, 150);
      if (!title) return jsonResponse({ error: "Job title is required." }, 400);

      const now = new Date().toISOString().slice(0, 19);
      const setActive = body.is_active !== false ? 1 : 0;
      if (setActive) {
        await db.prepare("UPDATE job_profiles SET is_active = 0").run();
      }
      const res = await db
        .prepare(
          `INSERT INTO job_profiles (
            title, department, required_skills, preferred_skills,
            min_experience, keywords, description, is_active, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          title,
          sanitizeForD1(body.department, 100),
          JSON.stringify(parseListField(body.required_skills)),
          JSON.stringify(parseListField(body.preferred_skills)),
          Number(body.min_experience || 0) || 0,
          JSON.stringify(parseListField(body.keywords)),
          sanitizeForD1(body.description, 500),
          setActive,
          now
        )
        .run();

      const insertedId = res && res.meta ? res.meta.last_row_id : null;
      const job = await getJobProfile(db, insertedId);
      return jsonResponse({ job }, 201);
    }

    const jobMatch = path.match(/^\/api\/jobs\/(\d+)$/);
    if (jobMatch) {
      const jobId = Number(jobMatch[1]);
      if (method === "PUT") {
        const existing = await db
          .prepare("SELECT * FROM job_profiles WHERE id = ?")
          .bind(jobId)
          .first();
        if (!existing) return jsonResponse({ error: "Job profile not found." }, 404);

        const body = await request.json();
        if (body.is_active) {
          await db.prepare("UPDATE job_profiles SET is_active = 0").run();
        }
        const nextActive =
          body.is_active === true ? 1 : body.is_active === false ? 0 : existing.is_active;

        await db
          .prepare(
            `UPDATE job_profiles
             SET title = ?, department = ?, required_skills = ?, preferred_skills = ?,
                 min_experience = ?, keywords = ?, description = ?, is_active = ?
             WHERE id = ?`
          )
          .bind(
            body.title !== undefined ? sanitizeForD1(body.title, 150) : existing.title,
            body.department !== undefined ? sanitizeForD1(body.department, 100) : existing.department,
            body.required_skills !== undefined
              ? JSON.stringify(parseListField(body.required_skills))
              : existing.required_skills,
            body.preferred_skills !== undefined
              ? JSON.stringify(parseListField(body.preferred_skills))
              : existing.preferred_skills,
            body.min_experience !== undefined
              ? Number(body.min_experience || 0) || 0
              : existing.min_experience,
            body.keywords !== undefined
              ? JSON.stringify(parseListField(body.keywords))
              : existing.keywords,
            body.description !== undefined ? sanitizeForD1(body.description, 500) : existing.description,
            nextActive,
            jobId
          )
          .run();

        const job = await getJobProfile(db, jobId);
        return jsonResponse({ job });
      }

      if (method === "DELETE") {
        const del = await db.prepare("DELETE FROM job_profiles WHERE id = ?").bind(jobId).run();
        if (!del.meta.changes) return jsonResponse({ error: "Job profile not found." }, 404);
        const active = await db
          .prepare("SELECT id FROM job_profiles WHERE is_active = 1 LIMIT 1")
          .first();
        if (!active) {
          const first = await db
            .prepare("SELECT id FROM job_profiles ORDER BY id ASC LIMIT 1")
            .first();
          if (first) {
            await db
              .prepare("UPDATE job_profiles SET is_active = 1 WHERE id = ?")
              .bind(first.id)
              .run();
          }
        }
        return jsonResponse({ deleted: true });
      }
    }

    // ---------------- Quick Returning-Candidate Check ----------------
    if (path === "/api/candidates/check" && method === "GET") {
      const q = String(url.searchParams.get("q") || "").trim();
      if (!q) return jsonResponse({ matches: [] });

      const qLower = q.toLowerCase();
      const qPhone = normalizePhone(q);
      const { results } = await db
        .prepare("SELECT * FROM candidates ORDER BY uploaded_at DESC, id DESC")
        .all();

      const matches = [];
      for (const r of results || []) {
        const emailVal = (r.email || "").trim().toLowerCase();
        const nameVal = (r.full_name || "").trim().toLowerCase();
        const phoneVal = normalizePhone(r.phone);

        let matchedBy = null;
        if (qLower === emailVal || (qLower.includes("@") && emailVal.includes(qLower))) {
          matchedBy = "email";
        } else if (qPhone.length >= 7 && phoneVal.includes(qPhone)) {
          matchedBy = "phone";
        } else if (nameVal.includes(qLower) || emailVal.includes(qLower)) {
          matchedBy = "name";
        }

        if (matchedBy) {
          matches.push({
            matched_by: matchedBy,
            id: r.id,
            full_name: r.full_name,
            email: r.email || "",
            phone: r.phone || "",
            interview_status: r.interview_status || "Pending",
            is_selected: Boolean(r.is_selected),
            reappear_count: Number(r.reappear_count || 0),
            uploaded_at: r.uploaded_at,
            interview_notes: r.interview_notes || "",
          });
        }
      }
      return jsonResponse({ query: q, matches });
    }

    // ---------------- Candidates List & Create (with Duplicate Detection) ----------------
    if (path === "/api/candidates" && method === "GET") {
      const jobId = Number(url.searchParams.get("job_id")) || null;
      const searchQ = String(url.searchParams.get("search") || "").trim().toLowerCase();
      const view = String(url.searchParams.get("view") || "all").toLowerCase();
      const sortBy = String(url.searchParams.get("sort") || "score").toLowerCase();

      const activeJob = await getJobProfile(db, jobId);
      const { results } = await db
        .prepare("SELECT * FROM candidates ORDER BY uploaded_at DESC, id DESC")
        .all();

      const evaluatedAll = (results || []).map((r) =>
        evaluateCandidate(deserializeCandidate(r, true), activeJob)
      );

      if (sortBy === "experience") {
        evaluatedAll.sort((a, b) => b.experience_years - a.experience_years || b.match_score - a.match_score);
      } else if (sortBy === "newest") {
        evaluatedAll.sort((a, b) => String(b.uploaded_at).localeCompare(String(a.uploaded_at)));
      } else if (sortBy === "name") {
        evaluatedAll.sort((a, b) => a.full_name.localeCompare(b.full_name));
      } else {
        evaluatedAll.sort(
          (a, b) =>
            b.match_score - a.match_score ||
            b.matched_required.length - a.matched_required.length ||
            b.experience_years - a.experience_years
        );
      }

      const stats = {
        total: evaluatedAll.length,
        best_suitable: evaluatedAll.filter((c) => c.match_score >= 75).length,
        shortlisted: evaluatedAll.filter((c) => c.interview_status === "Shortlisted").length,
        selected: evaluatedAll.filter((c) => c.is_selected).length,
        not_selected: evaluatedAll.filter((c) => !c.is_selected).length,
        returning: evaluatedAll.filter((c) => (c.reappear_count || 0) > 0).length,
      };

      let filtered = evaluatedAll;
      if (view === "best") filtered = filtered.filter((c) => c.match_score >= 75);
      else if (view === "shortlisted") filtered = filtered.filter((c) => c.interview_status === "Shortlisted");
      else if (view === "selected") filtered = filtered.filter((c) => c.is_selected);
      else if (view === "not_selected") filtered = filtered.filter((c) => !c.is_selected);
      else if (view === "returning") filtered = filtered.filter((c) => (c.reappear_count || 0) > 0);

      if (searchQ) {
        filtered = filtered.filter(
          (c) =>
            c.full_name.toLowerCase().includes(searchQ) ||
            c.email.toLowerCase().includes(searchQ) ||
            c.phone.toLowerCase().includes(searchQ) ||
            c.education.toLowerCase().includes(searchQ) ||
            c.interview_status.toLowerCase().includes(searchQ) ||
            (c.raw_text || "").toLowerCase().includes(searchQ) ||
            (c.skills || []).some((s) => s.toLowerCase().includes(searchQ))
        );
      }

      const compact = filtered.map(({ raw_text, ...rest }) => rest);
      return jsonResponse({ job: activeJob, stats, candidates: compact });
    }

    if (path === "/api/candidates" && method === "POST") {
      const body = await request.json();
      const normEmail = String(body.email || "").trim().toLowerCase();
      const normPhone = normalizePhone(body.phone);
      const normName = String(body.full_name || "").trim().toLowerCase();

      const { results } = await db
        .prepare("SELECT * FROM candidates ORDER BY uploaded_at DESC, id DESC")
        .all();
      const rows = results || [];

      let existingMatch = null;
      if (normEmail) {
        const hit = rows.find((r) => (r.email || "").trim().toLowerCase() === normEmail);
        if (hit) existingMatch = { matched_by: "email", row: hit };
      }
      if (!existingMatch && normPhone.length === 10) {
        const hit = rows.find((r) => normalizePhone(r.phone) === normPhone);
        if (hit) existingMatch = { matched_by: "phone", row: hit };
      }
      if (!existingMatch && normName && !normEmail && !normPhone) {
        const hit = rows.find((r) => (r.full_name || "").trim().toLowerCase() === normName);
        if (hit) existingMatch = { matched_by: "name", row: hit };
      }

      const now = new Date().toISOString().slice(0, 19);

      if (existingMatch) {
        const prev = deserializeCandidate(existingMatch.row, false);
        const history = prev.appearance_history;
        history.push({
          date: now,
          file_name: sanitizeForD1(body.file_name || "CV", 250),
          event: `Re-applied (matched by ${existingMatch.matched_by})`,
        });
        const newCount = (prev.reappear_count || 0) + 1;

        await db
          .prepare(
            `UPDATE candidates
             SET reappear_count = ?, appearance_history = ?, updated_at = ?
             WHERE id = ?`
          )
          .bind(newCount, JSON.stringify(history), now, prev.id)
          .run();

        return jsonResponse({
          duplicate: true,
          matched_by: existingMatch.matched_by,
          existing_id: prev.id,
          full_name: prev.full_name,
          email: prev.email,
          phone: prev.phone,
          previous_status: prev.interview_status,
          is_selected: prev.is_selected,
          uploaded_at: prev.uploaded_at,
          reappear_count: newCount,
          interview_notes: prev.interview_notes,
        });
      }

      const initialHistory = [
        {
          date: now,
          file_name: sanitizeForD1(body.file_name || "CV", 250),
          event: "Initial application",
        },
      ];

      const safeRawText = sanitizeForD1(body.raw_text, 35000);
      const safeSummary = sanitizeForD1(body.summary, 1000);
      const safeEducation = sanitizeForD1(body.education || "Not specified", 500) || "Not specified";
      const safeName = sanitizeForD1(body.full_name || "Candidate", 200) || "Candidate";
      const safeSkills = (Array.isArray(body.skills) ? body.skills : [])
        .map((s) => sanitizeForD1(s, 80))
        .filter(Boolean)
        .slice(0, 120);

      const ins = await db
        .prepare(
          `INSERT INTO candidates (
            full_name, email, phone, linkedin, github, skills,
            experience_years, education, summary, raw_text,
            file_name, file_type, interview_status, is_selected,
            interview_notes, reappear_count, appearance_history,
            uploaded_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 0, '', 0, ?, ?, ?)`
        )
        .bind(
          safeName,
          sanitizeForD1(body.email, 200),
          sanitizeForD1(body.phone, 80),
          sanitizeForD1(body.linkedin, 300),
          sanitizeForD1(body.github, 300),
          JSON.stringify(safeSkills),
          Number(body.experience_years || 0) || 0,
          safeEducation,
          safeSummary,
          safeRawText,
          sanitizeForD1(body.file_name || "CV", 250) || "CV",
          sanitizeForD1(body.file_type || "PDF", 20) || "PDF",
          JSON.stringify(initialHistory),
          now,
          now
        )
        .run();

      let createdRow = null;
      const insertedId = ins && ins.meta ? ins.meta.last_row_id : null;
      if (insertedId) {
        createdRow = await db
          .prepare("SELECT * FROM candidates WHERE id = ?")
          .bind(insertedId)
          .first();
      }
      if (!createdRow) {
        createdRow = await db
          .prepare("SELECT * FROM candidates ORDER BY id DESC LIMIT 1")
          .first();
      }
      const job = await getJobProfile(db, Number(body.job_id) || null);
      const evaluated = evaluateCandidate(deserializeCandidate(createdRow, false), job);
      return jsonResponse({ duplicate: false, candidate: evaluated }, 201);
    }

    // ---------------- Single Candidate Detail & Delete ----------------
    const candMatch = path.match(/^\/api\/candidates\/(\d+)$/);
    if (candMatch) {
      const candId = Number(candMatch[1]);
      if (method === "GET") {
        const row = await db.prepare("SELECT * FROM candidates WHERE id = ?").bind(candId).first();
        if (!row) return jsonResponse({ error: "Candidate not found." }, 404);
        const job = await getJobProfile(db, Number(url.searchParams.get("job_id")) || null);
        const evaluated = evaluateCandidate(deserializeCandidate(row, true), job);
        return jsonResponse({ candidate: evaluated, job });
      }
      if (method === "DELETE") {
        const del = await db.prepare("DELETE FROM candidates WHERE id = ?").bind(candId).run();
        if (!del.meta.changes) return jsonResponse({ error: "Candidate not found." }, 404);
        return jsonResponse({ deleted: true });
      }
    }

    // ---------------- Post-Interview Selection Checkbox & Status Update ----------------
    const selMatch = path.match(/^\/api\/candidates\/(\d+)\/selection$/);
    if (selMatch && method === "PATCH") {
      const candId = Number(selMatch[1]);
      const existing = await db
        .prepare("SELECT * FROM candidates WHERE id = ?")
        .bind(candId)
        .first();
      if (!existing) return jsonResponse({ error: "Candidate not found." }, 404);

      const body = await request.json();
      let newSelected = Number(existing.is_selected);
      let newStatus = existing.interview_status;
      let newNotes = existing.interview_notes;

      if (body.is_selected !== undefined && body.is_selected !== null) {
        newSelected = body.is_selected ? 1 : 0;
        if (body.interview_status === undefined) {
          if (newSelected === 1) newStatus = "Selected";
          else if (newStatus === "Selected") newStatus = "Not Selected";
        }
      }
      if (body.interview_status !== undefined && body.interview_status !== null) {
        newStatus = String(body.interview_status);
        if (body.is_selected === undefined) {
          if (newStatus === "Selected") newSelected = 1;
          else if (
            ["Rejected", "Not Selected", "Pending", "Interviewed", "Shortlisted"].includes(
              newStatus
            )
          ) {
            newSelected = 0;
          }
        }
      }
      if (body.interview_notes !== undefined && body.interview_notes !== null) {
        newNotes = sanitizeForD1(body.interview_notes, 2000);
      }

      const now = new Date().toISOString().slice(0, 19);
      await db
        .prepare(
          `UPDATE candidates
           SET is_selected = ?, interview_status = ?, interview_notes = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(newSelected, newStatus, newNotes, now, candId)
        .run();

      const updatedRow = await db
        .prepare("SELECT * FROM candidates WHERE id = ?")
        .bind(candId)
        .first();
      const job = await getJobProfile(db, Number(body.job_id) || null);
      const evaluated = evaluateCandidate(deserializeCandidate(updatedRow, false), job);
      return jsonResponse({ candidate: evaluated });
    }

    return jsonResponse({ error: "API route not found." }, 404);
  } catch (err) {
    return jsonResponse({ error: err.message || "Internal server error" }, 500);
  }
}
