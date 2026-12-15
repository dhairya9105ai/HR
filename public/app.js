/**
 * Pharma CV Hiring & Candidate Screening Portal - Frontend Logic
 * Supports Cloudflare D1 (Shared Cloud DB) + LocalStorage fallback,
 * 1-Click Saved Criteria Shortcuts, Pharma Skill Chip Picker,
 * Duplicate / Returning Candidate Detection, Shortlisted Filter, and Live Selection.
 */

const PHARMA_DEFAULT_SHORTCUTS = [
  {
    id: 1,
    name: "QA Officer / Executive",
    title: "QA Officer / Executive (Quality Assurance)",
    department: "Quality Assurance",
    required_skills: ["QA", "cGMP", "SOP", "CAPA", "Deviation Management", "B.Pharm"],
    preferred_skills: ["Process Validation", "Change Control", "QMS", "Internal Audit", "BMR", "M.Pharm"],
    min_experience: 2.0,
    keywords: ["Quality Assurance", "Compliance", "USFDA", "WHO-GMP"],
    description: "Ensure shop-floor cGMP compliance, BMR/BPR review, CAPA, deviation handling, and process validation.",
    is_builtin: true,
  },
  {
    id: 2,
    name: "QC Chemist (HPLC / Lab)",
    title: "QC Chemist / Analyst (HPLC & Analytical Lab)",
    department: "Quality Control",
    required_skills: ["QC", "HPLC", "Dissolution", "Wet Chemistry", "GLP"],
    preferred_skills: ["GC", "UV-Vis", "Karl Fischer", "Stability Studies", "Method Validation", "OOS", "LIMS"],
    min_experience: 1.5,
    keywords: ["B.Sc", "M.Sc", "B.Pharm", "Analytical", "CoA"],
    description: "Conduct raw material, finished product, and stability sample analysis using HPLC, GC, and Dissolution under GLP.",
    is_builtin: true,
  },
  {
    id: 3,
    name: "Production / Mfg Officer",
    title: "Production / Manufacturing Officer (Solid Orals)",
    department: "Production",
    required_skills: ["cGMP", "Granulation", "Tablet Compression", "BMR", "Line Clearance"],
    preferred_skills: ["Film Coating", "Capsule Filling", "FBD", "RMG", "SOP", "SAP PP"],
    min_experience: 2.0,
    keywords: ["B.Pharm", "M.Pharm", "Pharmaceutical Manufacturing", "Batch"],
    description: "Supervise tablet/capsule manufacturing operations including granulation, compression, coating, and online BMR entries.",
    is_builtin: true,
  },
  {
    id: 4,
    name: "Regulatory Affairs (RA)",
    title: "Regulatory Affairs (RA) Executive",
    department: "Regulatory Affairs",
    required_skills: ["Regulatory Affairs", "Dossier Preparation", "CTD", "CDSCO", "M.Pharm"],
    preferred_skills: ["eCTD", "WHO-GMP", "USFDA", "MHRA", "DMF", "Stability Studies", "Artwork Review"],
    min_experience: 2.0,
    keywords: ["B.Pharm", "Registration", "Submission", "Guidelines"],
    description: "Compile CTD/eCTD dossiers, manage CDSCO/WHO-GMP/MHRA registrations, post-approval variations, and artwork compliance.",
    is_builtin: true,
  },
  {
    id: 5,
    name: "F&D / R&D Scientist",
    title: "Formulation & Development (F&D / R&D) Scientist",
    department: "R&D / Formulation",
    required_skills: ["Formulation Development", "F&D", "M.Pharm", "Dissolution", "Stability Studies"],
    preferred_skills: ["Scale-Up", "Technology Transfer", "ICH Guidelines", "Excipients", "HPLC"],
    min_experience: 2.0,
    keywords: ["R&D", "Solid Orals", "Tablets", "Capsules", "Prototype"],
    description: "Develop stable generic/novel pharmaceutical formulations, conduct lab trials, stability studies, and plant scale-up.",
    is_builtin: true,
  },
  {
    id: 6,
    name: "Pharma Sales / MR",
    title: "Medical Representative (MR) / Area Sales Manager",
    department: "Pharma Sales & Marketing",
    required_skills: ["Pharma Sales", "Medical Detailing", "Doctor Calls", "Territory Management", "Secondary Sales"],
    preferred_skills: ["Stockist Management", "KOL Management", "Product Management", "B.Pharm", "D.Pharm"],
    min_experience: 1.0,
    keywords: ["Target Achievement", "Chemist", "Distributor", "Rx"],
    description: "Promote pharmaceutical brands to doctors and hospitals, manage stockists, and achieve monthly secondary sales targets.",
    is_builtin: true,
  },
];

const state = {
  useD1: false,
  jobs: [],
  shortcuts: [],
  activeJobId: null,
  activeJob: null,
  candidates: [],
  view: "all",
  sort: "score",
  search: "",
  chipTargetField: "jobReqSkills",
  activeChipCategoryIdx: 0,
};

const els = {
  storageModeBadge: document.getElementById("storageModeBadge"),
  d1NoticeBanner: document.getElementById("d1NoticeBanner"),
  btnDismissD1Notice: document.getElementById("btnDismissD1Notice"),
  jobSelect: document.getElementById("jobSelect"),
  bannerDept: document.getElementById("bannerDept"),
  bannerTitle: document.getElementById("bannerTitle"),
  bannerCriteria: document.getElementById("bannerCriteria"),
  dashboardShortcutsList: document.getElementById("dashboardShortcutsList"),
  btnQuickSaveShortcut: document.getElementById("btnQuickSaveShortcut"),
  statTotal: document.getElementById("statTotal"),
  statBest: document.getElementById("statBest"),
  statShortlisted: document.getElementById("statShortlisted"),
  statSelected: document.getElementById("statSelected"),
  statNotSelected: document.getElementById("statNotSelected"),
  statReturning: document.getElementById("statReturning"),
  dropZone: document.getElementById("dropZone"),
  cvFileInput: document.getElementById("cvFileInput"),
  btnBrowseFiles: document.getElementById("btnBrowseFiles"),
  uploadStatus: document.getElementById("uploadStatus"),
  uploadErrorBox: document.getElementById("uploadErrorBox"),
  uploadErrorList: document.getElementById("uploadErrorList"),
  btnDismissErrors: document.getElementById("btnDismissErrors"),
  duplicateAlertBox: document.getElementById("duplicateAlertBox"),
  duplicateAlertList: document.getElementById("duplicateAlertList"),
  btnDismissDuplicates: document.getElementById("btnDismissDuplicates"),
  dupCheckInput: document.getElementById("dupCheckInput"),
  btnDupCheck: document.getElementById("btnDupCheck"),
  dupCheckResult: document.getElementById("dupCheckResult"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  candidatesBody: document.getElementById("candidatesBody"),
  candidateModal: document.getElementById("candidateModal"),
  modalCandName: document.getElementById("modalCandName"),
  modalCandContact: document.getElementById("modalCandContact"),
  candidateModalBody: document.getElementById("candidateModalBody"),
  jobModal: document.getElementById("jobModal"),
  jobModalTitle: document.getElementById("jobModalTitle"),
  jobForm: document.getElementById("jobForm"),
  jobFormId: document.getElementById("jobFormId"),
  modalShortcutsList: document.getElementById("modalShortcutsList"),
  pharmaCatTabs: document.getElementById("pharmaCatTabs"),
  pharmaSkillChips: document.getElementById("pharmaSkillChips"),
  jobTitle: document.getElementById("jobTitle"),
  jobDept: document.getElementById("jobDept"),
  jobReqSkills: document.getElementById("jobReqSkills"),
  jobPrefSkills: document.getElementById("jobPrefSkills"),
  jobMinExp: document.getElementById("jobMinExp"),
  jobKeywords: document.getElementById("jobKeywords"),
  jobDesc: document.getElementById("jobDesc"),
  jobShortcutName: document.getElementById("jobShortcutName"),
  btnSaveAsShortcut: document.getElementById("btnSaveAsShortcut"),
  btnDeleteJob: document.getElementById("btnDeleteJob"),
  btnManageJobs: document.getElementById("btnManageJobs"),
  btnNewJob: document.getElementById("btnNewJob"),
  btnExportCsv: document.getElementById("btnExportCsv"),
  toastContainer: document.getElementById("toastContainer"),
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "success" ? "toast-success" : type === "error" ? "toast-error" : ""}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// ===========================================================================
// LocalStorage Fallback Adapter (used automatically when D1 is not bound)
// ===========================================================================
const LS_JOBS_KEY = "cf_pharma_portal_jobs_v1";
const LS_SHORTCUTS_KEY = "cf_pharma_portal_shortcuts_v1";
const LS_CANDS_KEY = "cf_pharma_portal_cands_v1";

function lsNormalizePhone(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : d;
}

function lsParseList(val) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  return String(val || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function lsGetJobs() {
  let jobs = JSON.parse(localStorage.getItem(LS_JOBS_KEY) || "null");
  if (!jobs || !jobs.length) {
    const now = new Date().toISOString().slice(0, 19);
    jobs = PHARMA_DEFAULT_SHORTCUTS.map((p, idx) => ({
      id: idx + 1,
      title: p.title,
      department: p.department,
      required_skills: [...p.required_skills],
      preferred_skills: [...p.preferred_skills],
      min_experience: p.min_experience,
      keywords: [...p.keywords],
      description: p.description,
      is_active: idx === 0,
      created_at: now,
    }));
    localStorage.setItem(LS_JOBS_KEY, JSON.stringify(jobs));
  }
  return jobs;
}

function lsSaveJobs(jobs) {
  localStorage.setItem(LS_JOBS_KEY, JSON.stringify(jobs));
}

function lsGetShortcuts() {
  let shortcuts = JSON.parse(localStorage.getItem(LS_SHORTCUTS_KEY) || "null");
  if (!shortcuts || !shortcuts.length) {
    shortcuts = PHARMA_DEFAULT_SHORTCUTS.map((p) => ({ ...p }));
    localStorage.setItem(LS_SHORTCUTS_KEY, JSON.stringify(shortcuts));
  }
  return shortcuts;
}

function lsSaveShortcuts(shortcuts) {
  localStorage.setItem(LS_SHORTCUTS_KEY, JSON.stringify(shortcuts));
}

function lsGetCands() {
  return JSON.parse(localStorage.getItem(LS_CANDS_KEY) || "[]");
}

function lsSaveCands(cands) {
  localStorage.setItem(LS_CANDS_KEY, JSON.stringify(cands));
}

// ===========================================================================
// Backend Detection (/api/health)
// ===========================================================================
async function detectBackendMode() {
  try {
    const res = await fetch("/api/health");
    if (res.ok) {
      const data = await res.json();
      if (data && data.d1 === true) {
        state.useD1 = true;
        els.storageModeBadge.textContent = "Cloudflare D1 (Shared Cloud DB)";
        els.storageModeBadge.classList.add("is-d1");
        return;
      }
    }
  } catch {
    // Static mode fallback
  }
  state.useD1 = false;
  els.storageModeBadge.textContent = "Browser Storage Mode";
  els.storageModeBadge.classList.add("is-local");
  els.d1NoticeBanner.classList.remove("hidden");
}

// ===========================================================================
// Saved Criteria Shortcuts (Load, Apply in 1 Click, Save, Delete)
// ===========================================================================
async function loadShortcuts() {
  if (state.useD1) {
    const data = await apiFetch("/api/shortcuts");
    state.shortcuts = data.shortcuts || [];
  } else {
    state.shortcuts = lsGetShortcuts();
  }
  renderDashboardShortcuts();
  renderModalShortcuts();
}

function renderDashboardShortcuts() {
  if (!state.shortcuts.length) {
    els.dashboardShortcutsList.innerHTML =
      '<span class="muted" style="font-size:12px;">No saved shortcuts yet. Click "Save Current as Shortcut" to add one.</span>';
    return;
  }

  const activeTitleLower = (state.activeJob?.title || "").trim().toLowerCase();

  els.dashboardShortcutsList.innerHTML = state.shortcuts
    .map((sc) => {
      const isActive = sc.title.trim().toLowerCase() === activeTitleLower;
      const delBtn = !sc.is_builtin
        ? `<span class="shortcut-del js-delete-shortcut" data-id="${sc.id}" title="Remove saved shortcut">&times;</span>`
        : "";
      return `
        <button
          type="button"
          class="shortcut-pill ${isActive ? "is-active" : ""} js-apply-shortcut"
          data-id="${sc.id}"
          title="Required: ${escapeHtml((sc.required_skills || []).join(", "))} | Min Exp: ${sc.min_experience} yr(s)"
        >
          <span>${escapeHtml(sc.name)}</span>
          ${sc.department ? `<span class="pill-dept">${escapeHtml(sc.department)}</span>` : ""}
          ${delBtn}
        </button>
      `;
    })
    .join("");
}

function renderModalShortcuts() {
  if (!els.modalShortcutsList) return;
  els.modalShortcutsList.innerHTML = state.shortcuts
    .map(
      (sc) => `
      <button
        type="button"
        class="shortcut-pill js-fill-shortcut"
        data-id="${sc.id}"
        title="Click to auto-fill form with ${escapeHtml(sc.title)}"
      >
        <span>${escapeHtml(sc.name)}</span>
        ${sc.department ? `<span class="pill-dept">${escapeHtml(sc.department)}</span>` : ""}
      </button>
    `
    )
    .join("");
}

async function applyShortcutById(shortcutId) {
  const sc = state.shortcuts.find((s) => Number(s.id) === Number(shortcutId));
  if (!sc) return;

  try {
    let targetJobId;
    if (state.useD1) {
      const res = await apiFetch(`/api/shortcuts/${sc.id}/apply`, { method: "POST" });
      targetJobId = res.job.id;
    } else {
      const jobs = lsGetJobs().map((j) => ({ ...j, is_active: false }));
      const existing = jobs.find(
        (j) => j.title.trim().toLowerCase() === sc.title.trim().toLowerCase()
      );
      if (existing) {
        existing.department = sc.department;
        existing.required_skills = [...sc.required_skills];
        existing.preferred_skills = [...sc.preferred_skills];
        existing.min_experience = sc.min_experience;
        existing.keywords = [...sc.keywords];
        existing.description = sc.description;
        existing.is_active = true;
        targetJobId = existing.id;
      } else {
        targetJobId = jobs.reduce((m, j) => Math.max(m, Number(j.id) || 0), 0) + 1;
        jobs.push({
          id: targetJobId,
          title: sc.title,
          department: sc.department,
          required_skills: [...sc.required_skills],
          preferred_skills: [...sc.preferred_skills],
          min_experience: sc.min_experience,
          keywords: [...sc.keywords],
          description: sc.description,
          is_active: true,
          created_at: new Date().toISOString().slice(0, 19),
        });
      }
      lsSaveJobs(jobs);
    }

    await loadJobs(targetJobId);
    renderDashboardShortcuts();
    await loadCandidates();
    showToast(`Applied shortcut "${sc.name}" — all CVs re-ranked!`, "success");
  } catch (err) {
    showToast(`Could not apply shortcut: ${err.message}`, "error");
  }
}

async function saveCriteriaShortcut(shortcutData) {
  const name = (shortcutData.name || shortcutData.title || "").trim();
  const title = (shortcutData.title || shortcutData.name || "").trim();
  if (!name || !title) {
    showToast("Please enter a Job Role Title before saving a shortcut.", "error");
    return;
  }

  try {
    if (state.useD1) {
      await apiFetch("/api/shortcuts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          title,
          department: shortcutData.department || "",
          required_skills: shortcutData.required_skills || [],
          preferred_skills: shortcutData.preferred_skills || [],
          min_experience: Number(shortcutData.min_experience || 0),
          keywords: shortcutData.keywords || [],
          description: shortcutData.description || "",
        }),
      });
    } else {
      const shortcuts = lsGetShortcuts();
      const formatted = {
        name,
        title,
        department: (shortcutData.department || "").trim(),
        required_skills: lsParseList(shortcutData.required_skills),
        preferred_skills: lsParseList(shortcutData.preferred_skills),
        min_experience: Number(shortcutData.min_experience || 0),
        keywords: lsParseList(shortcutData.keywords),
        description: (shortcutData.description || "").trim(),
        is_builtin: false,
      };
      const idx = shortcuts.findIndex((s) => s.name.trim().toLowerCase() === name.toLowerCase());
      if (idx >= 0) {
        shortcuts[idx] = { ...shortcuts[idx], ...formatted };
      } else {
        const nextId = shortcuts.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
        shortcuts.unshift({ id: nextId, ...formatted });
      }
      lsSaveShortcuts(shortcuts);
    }

    await loadShortcuts();
    showToast(`Saved "${name}" to your permanent Criteria Shortcuts!`, "success");
  } catch (err) {
    showToast(`Failed to save shortcut: ${err.message}`, "error");
  }
}

async function deleteShortcutById(shortcutId) {
  if (!confirm("Remove this saved criteria shortcut?")) return;
  try {
    if (state.useD1) {
      await apiFetch(`/api/shortcuts/${shortcutId}`, { method: "DELETE" });
    } else {
      lsSaveShortcuts(lsGetShortcuts().filter((s) => Number(s.id) !== Number(shortcutId)));
    }
    await loadShortcuts();
    showToast("Saved shortcut removed.", "info");
  } catch (err) {
    showToast(`Could not delete shortcut: ${err.message}`, "error");
  }
}

// ===========================================================================
// Pharma Quick-Pick Skill Chips inside Job Criteria Modal
// ===========================================================================
function renderPharmaChipPicker() {
  const groups = window.CVEngine.PHARMA_SKILL_GROUPS || [];
  if (!groups.length) return;

  els.pharmaCatTabs.innerHTML = groups
    .map(
      (g, idx) => `
      <button
        type="button"
        class="cat-tab-btn ${idx === state.activeChipCategoryIdx ? "active" : ""} js-pharma-cat"
        data-idx="${idx}"
      >
        ${escapeHtml(g.category)}
      </button>
    `
    )
    .join("");

  const activeGroup = groups[state.activeChipCategoryIdx] || groups[0];
  const targetInput = document.getElementById(state.chipTargetField);
  const currentTokens = new Set(
    lsParseList(targetInput ? targetInput.value : "").map((t) => t.toLowerCase())
  );

  els.pharmaSkillChips.innerHTML = activeGroup.skills
    .map((skill) => {
      const selected = currentTokens.has(skill.toLowerCase());
      return `
        <button
          type="button"
          class="skill-pick-chip ${selected ? "is-selected" : ""} js-pick-skill"
          data-skill="${escapeHtml(skill)}"
        >
          ${selected ? "&#10003; " : "+ "}${escapeHtml(skill)}
        </button>
      `;
    })
    .join("");
}

function toggleSkillInTargetField(skill) {
  const input = document.getElementById(state.chipTargetField);
  if (!input) return;
  const items = lsParseList(input.value);
  const idx = items.findIndex((item) => item.toLowerCase() === skill.toLowerCase());
  if (idx >= 0) {
    items.splice(idx, 1);
  } else {
    items.push(skill);
  }
  input.value = items.join(", ");
  renderPharmaChipPicker();
}

// ===========================================================================
// Jobs Management
// ===========================================================================
async function loadJobs(selectJobId = null) {
  if (state.useD1) {
    const data = await apiFetch("/api/jobs");
    state.jobs = data.jobs || [];
  } else {
    state.jobs = lsGetJobs();
  }

  if (selectJobId) {
    state.activeJobId = selectJobId;
  } else if (!state.activeJobId || !state.jobs.some((j) => j.id === state.activeJobId)) {
    const active = state.jobs.find((j) => j.is_active) || state.jobs[0];
    state.activeJobId = active ? active.id : null;
  }

  els.jobSelect.innerHTML = state.jobs
    .map(
      (j) =>
        `<option value="${j.id}" ${j.id === state.activeJobId ? "selected" : ""}>${escapeHtml(j.title)}</option>`
    )
    .join("");

  state.activeJob = state.jobs.find((j) => j.id === state.activeJobId) || null;
  renderActiveJobBanner();
  renderDashboardShortcuts();
}

function renderActiveJobBanner() {
  const job = state.activeJob;
  if (!job) {
    els.bannerDept.textContent = "No Role";
    els.bannerTitle.textContent = "Select a Pharma Shortcut or Create Criteria";
    els.bannerCriteria.innerHTML = "<span>Click any saved shortcut below to start ranking CVs immediately.</span>";
    return;
  }
  els.bannerDept.textContent = job.department || "Pharmaceuticals";
  els.bannerTitle.textContent = job.title;
  els.bannerCriteria.innerHTML = `
    <div><strong>Required Skills:</strong> ${escapeHtml(job.required_skills.join(", ") || "Any")}</div>
    <div><strong>Preferred Skills:</strong> ${escapeHtml(job.preferred_skills.join(", ") || "None")}</div>
    <div><strong>Min Experience:</strong> ${job.min_experience} yr(s)</div>
    ${job.keywords.length ? `<div><strong>Keywords:</strong> ${escapeHtml(job.keywords.join(", "))}</div>` : ""}
  `;
}

// ===========================================================================
// Candidates Loading, Filtering & Rendering
// ===========================================================================
async function loadCandidates() {
  let stats;
  if (state.useD1) {
    const params = new URLSearchParams({
      view: state.view,
      sort: state.sort,
      search: state.search,
    });
    if (state.activeJobId) params.set("job_id", state.activeJobId);
    const data = await apiFetch(`/api/candidates?${params.toString()}`);
    state.candidates = data.candidates || [];
    stats = data.stats;
    if (data.job) {
      state.activeJob = data.job;
      renderActiveJobBanner();
      renderDashboardShortcuts();
    }
  } else {
    const job = state.activeJob;
    const all = lsGetCands().map((c) => window.CVEngine.evaluateCandidate(c, job));

    if (state.sort === "experience") {
      all.sort((a, b) => b.experience_years - a.experience_years || b.match_score - a.match_score);
    } else if (state.sort === "newest") {
      all.sort((a, b) => String(b.uploaded_at).localeCompare(String(a.uploaded_at)));
    } else if (state.sort === "name") {
      all.sort((a, b) => a.full_name.localeCompare(b.full_name));
    } else {
      all.sort(
        (a, b) =>
          b.match_score - a.match_score ||
          b.matched_required.length - a.matched_required.length ||
          b.experience_years - a.experience_years
      );
    }

    stats = {
      total: all.length,
      best_suitable: all.filter((c) => c.match_score >= 75).length,
      shortlisted: all.filter((c) => c.interview_status === "Shortlisted").length,
      selected: all.filter((c) => c.is_selected).length,
      not_selected: all.filter((c) => !c.is_selected).length,
      returning: all.filter((c) => (c.reappear_count || 0) > 0).length,
    };

    let filtered = all;
    if (state.view === "best") filtered = filtered.filter((c) => c.match_score >= 75);
    else if (state.view === "shortlisted") filtered = filtered.filter((c) => c.interview_status === "Shortlisted");
    else if (state.view === "selected") filtered = filtered.filter((c) => c.is_selected);
    else if (state.view === "not_selected") filtered = filtered.filter((c) => !c.is_selected);
    else if (state.view === "returning") filtered = filtered.filter((c) => (c.reappear_count || 0) > 0);

    const q = state.search.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(
        (c) =>
          c.full_name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.education.toLowerCase().includes(q) ||
          c.interview_status.toLowerCase().includes(q) ||
          (c.raw_text || "").toLowerCase().includes(q) ||
          (c.skills || []).some((s) => s.toLowerCase().includes(q))
      );
    }
    state.candidates = filtered;
  }

  const s = stats || { total: 0, best_suitable: 0, shortlisted: 0, selected: 0, not_selected: 0, returning: 0 };
  els.statTotal.textContent = s.total;
  els.statBest.textContent = s.best_suitable;
  els.statShortlisted.textContent = s.shortlisted || 0;
  els.statSelected.textContent = s.selected;
  els.statNotSelected.textContent = s.not_selected;
  els.statReturning.textContent = s.returning || 0;

  renderCandidatesTable();
}

function scoreClasses(score) {
  if (score >= 75) return { fill: "fill-best", badge: "badge-best" };
  if (score >= 55) return { fill: "fill-good", badge: "badge-good" };
  if (score >= 35) return { fill: "fill-mod", badge: "badge-mod" };
  return { fill: "fill-low", badge: "badge-low" };
}

function renderCandidatesTable() {
  if (!state.candidates.length) {
    els.candidatesBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          No candidates match this filter yet. Upload PDF or DOCX CVs above to automatically extract Pharma qualifications, skills, and rank them!
        </td>
      </tr>
    `;
    return;
  }

  els.candidatesBody.innerHTML = state.candidates
    .map((c) => {
      const sc = scoreClasses(c.match_score);
      const matchedChips = (c.matched_required || [])
        .map((s) => `<span class="chip chip-match">&#10003; ${escapeHtml(s)}</span>`)
        .join("");
      const missingChips = (c.missing_required || [])
        .slice(0, 3)
        .map((s) => `<span class="chip chip-miss">&times; ${escapeHtml(s)}</span>`)
        .join("");
      const extraCount = Math.max(0, (c.skills || []).length - (c.matched_required || []).length);
      const extraChip = extraCount > 0 ? `<span class="chip chip-extra">+${extraCount} other</span>` : "";

      const returningBadge =
        c.reappear_count > 0
          ? `<span class="returning-badge" title="This applicant has submitted ${c.reappear_count + 1} times">Returning (${c.reappear_count + 1}x)</span>`
          : "";

      const statuses = ["Pending", "Shortlisted", "Interviewed", "Selected", "Not Selected", "Rejected"];
      const statusOptions = statuses
        .map(
          (st) =>
            `<option value="${st}" ${c.interview_status === st ? "selected" : ""}>${st}</option>`
        )
        .join("");

      return `
        <tr class="${c.is_selected ? "row-selected" : ""}" data-id="${c.id}">
          <td class="col-check">
            <label class="select-toggle" title="Check to mark candidate as Selected after interview">
              <input
                type="checkbox"
                class="js-select-checkbox"
                data-id="${c.id}"
                ${c.is_selected ? "checked" : ""}
              />
              <span class="select-caption ${c.is_selected ? "is-yes" : ""}">
                ${c.is_selected ? "Selected" : "Not Selected"}
              </span>
            </label>
          </td>
          <td>
            <div class="cand-name js-open-detail" data-id="${c.id}">
              ${escapeHtml(c.full_name)}
              <span class="file-badge">${escapeHtml(c.file_type)}</span>
              ${returningBadge}
            </div>
            <div class="cand-meta">
              ${c.email ? escapeHtml(c.email) : "No email detected"}
              ${c.phone ? ` &bull; ${escapeHtml(c.phone)}` : ""}
            </div>
            <div class="cand-meta">${escapeHtml(c.file_name)}</div>
          </td>
          <td>
            <div class="score-wrap">
              <div class="score-row">
                <span class="score-num">${c.match_score}%</span>
                <span class="badge ${sc.badge}">${escapeHtml(c.suitability_label)}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${sc.fill}" style="width: ${c.match_score}%"></div>
              </div>
            </div>
          </td>
          <td>
            <div class="chips">${matchedChips}${missingChips}${extraChip}</div>
          </td>
          <td>
            <div><strong>${c.experience_years} yr(s)</strong> ${c.experience_met ? '<span style="color:#15803d">&#10003;</span>' : ""}</div>
            <div class="cand-meta" title="${escapeHtml(c.education)}">${escapeHtml(c.education).slice(0, 60)}${c.education.length > 60 ? "..." : ""}</div>
          </td>
          <td>
            <select class="status-select status-${escapeHtml(c.interview_status)} js-status-select" data-id="${c.id}">
              ${statusOptions}
            </select>
          </td>
          <td class="col-actions">
            <div class="action-group">
              <button class="btn btn-secondary btn-sm js-open-detail" data-id="${c.id}">Details</button>
              <button class="btn btn-danger btn-sm js-delete-cand" data-id="${c.id}" title="Delete Candidate">&times;</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

// ===========================================================================
// Upload CVs, Error Box & Duplicate Alert Banner
// ===========================================================================
function renderDuplicateAlerts(dupList) {
  if (!dupList || !dupList.length) return;
  els.duplicateAlertList.innerHTML = dupList
    .map((d) => {
      const firstDate = (d.uploaded_at || "").slice(0, 10);
      const notesSnippet = d.interview_notes
        ? ` | Notes: "${escapeHtml(d.interview_notes.slice(0, 80))}"`
        : "";
      return `
        <div class="duplicate-item">
          <div>
            <strong>${escapeHtml(d.full_name)}</strong>
            <span class="returning-badge">Matched by ${escapeHtml(d.matched_by)}</span>
            <div class="cand-meta">
              Uploaded file: <em>${escapeHtml(d.file)}</em> &bull;
              First appeared: <strong>${escapeHtml(firstDate)}</strong> &bull;
              Previous status: <strong>${escapeHtml(d.previous_status)}</strong>${notesSnippet}
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-sm js-open-existing" data-id="${d.existing_id}">
            View Existing Profile
          </button>
        </div>
      `;
    })
    .join("");
  els.duplicateAlertBox.classList.remove("hidden");
}

function saveCandidateToLocalStorage(parsed) {
  const cands = lsGetCands();
  const normEmail = (parsed.email || "").trim().toLowerCase();
  const normPhone = lsNormalizePhone(parsed.phone);
  const normName = (parsed.full_name || "").trim().toLowerCase();

  let existing = null;
  let matchedBy = null;

  if (normEmail) {
    existing = cands.find((c) => (c.email || "").trim().toLowerCase() === normEmail);
    if (existing) matchedBy = "email";
  }
  if (!existing && normPhone.length === 10) {
    existing = cands.find((c) => lsNormalizePhone(c.phone) === normPhone);
    if (existing) matchedBy = "phone";
  }
  if (!existing && normName && !normEmail && !normPhone) {
    existing = cands.find((c) => (c.full_name || "").trim().toLowerCase() === normName);
    if (existing) matchedBy = "name";
  }

  const now = new Date().toISOString().slice(0, 19);
  if (existing) {
    existing.reappear_count = (existing.reappear_count || 0) + 1;
    existing.appearance_history = existing.appearance_history || [
      { date: existing.uploaded_at, file_name: existing.file_name, event: "Initial application" },
    ];
    existing.appearance_history.push({
      date: now,
      file_name: parsed.file_name,
      event: `Re-applied (matched by ${matchedBy})`,
    });
    existing.updated_at = now;
    lsSaveCands(cands);
    return {
      duplicate: true,
      matched_by: matchedBy,
      existing_id: existing.id,
      full_name: existing.full_name,
      previous_status: existing.interview_status,
      uploaded_at: existing.uploaded_at,
      interview_notes: existing.interview_notes,
    };
  }

  const nextId = cands.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0) + 1;
  const record = {
    id: nextId,
    ...parsed,
    interview_status: "Pending",
    is_selected: false,
    interview_notes: "",
    reappear_count: 0,
    appearance_history: [{ date: now, file_name: parsed.file_name, event: "Initial application" }],
    uploaded_at: now,
    updated_at: now,
  };
  cands.unshift(record);
  lsSaveCands(cands);
  return { duplicate: false, candidate: record };
}

async function handleFilesUpload(fileList) {
  if (!fileList || !fileList.length) return;
  const extraSkills = [];
  for (const j of state.jobs) {
    extraSkills.push(...(j.required_skills || []), ...(j.preferred_skills || []));
  }
  for (const sc of state.shortcuts) {
    extraSkills.push(...(sc.required_skills || []), ...(sc.preferred_skills || []));
  }

  els.uploadStatus.textContent = `Parsing, checking duplicates & analyzing ${fileList.length} CV file(s)...`;
  let okCount = 0;
  const dupList = [];
  const errors = [];

  for (const file of fileList) {
    try {
      const parsed = await window.CVEngine.parseCvFile(file, extraSkills);
      if (state.useD1) {
        const res = await apiFetch("/api/candidates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...parsed, job_id: state.activeJobId }),
        });
        if (res.duplicate) {
          dupList.push({ ...res, file: file.name });
        } else {
          okCount += 1;
        }
      } else {
        const res = saveCandidateToLocalStorage(parsed);
        if (res.duplicate) {
          dupList.push({ ...res, file: file.name });
        } else {
          okCount += 1;
        }
      }
    } catch (err) {
      errors.push({ file: file.name, error: err.message });
    }
  }

  if (okCount > 0) {
    showToast(`Uploaded & analyzed ${okCount} new CV(s) successfully!`, "success");
  }
  if (dupList.length > 0) {
    renderDuplicateAlerts(dupList);
    showToast(`${dupList.length} returning candidate(s) flagged — already in database.`, "error");
  }
  if (errors.length > 0) {
    els.uploadErrorList.innerHTML = errors
      .map(
        (e) =>
          `<div class="error-item"><strong>${escapeHtml(e.file)}:</strong> ${escapeHtml(e.error)}</div>`
      )
      .join("");
    els.uploadErrorBox.classList.remove("hidden");
    showToast(`${errors.length} file(s) failed: ${errors[0].file} — ${errors[0].error}`, "error");
  } else {
    els.uploadErrorBox.classList.add("hidden");
  }

  const summary = [];
  if (okCount) summary.push(`Added ${okCount} new`);
  if (dupList.length) summary.push(`${dupList.length} returning candidate(s) flagged`);
  if (errors.length) summary.push(`${errors.length} failed`);
  els.uploadStatus.textContent = summary.join(" • ") || "Done.";

  els.cvFileInput.value = "";
  await loadCandidates();
}

// ===========================================================================
// Quick Manual History Check
// ===========================================================================
async function runQuickHistoryCheck() {
  const q = els.dupCheckInput.value.trim();
  if (!q) {
    els.dupCheckResult.innerHTML = "";
    return;
  }
  try {
    let matches = [];
    if (state.useD1) {
      const data = await apiFetch(`/api/candidates/check?q=${encodeURIComponent(q)}`);
      matches = data.matches || [];
    } else {
      const qLower = q.toLowerCase();
      const qPhone = lsNormalizePhone(q);
      for (const c of lsGetCands()) {
        const e = (c.email || "").toLowerCase();
        const n = (c.full_name || "").toLowerCase();
        const p = lsNormalizePhone(c.phone);
        let by = null;
        if (qLower === e || (qLower.includes("@") && e.includes(qLower))) by = "email";
        else if (qPhone.length >= 7 && p.includes(qPhone)) by = "phone";
        else if (n.includes(qLower) || e.includes(qLower)) by = "name";
        if (by) matches.push({ ...c, matched_by: by });
      }
    }

    if (!matches.length) {
      els.dupCheckResult.innerHTML = `<span style="color:#15803d;font-weight:600;">&#10003; No prior record found for "${escapeHtml(q)}" — new applicant.</span>`;
      return;
    }
    els.dupCheckResult.innerHTML = matches
      .map((m) => {
        const firstDate = (m.uploaded_at || "").slice(0, 10);
        return `
          <div class="duplicate-item" style="margin-top:6px;">
            <div>
              <strong>&#9888; Appeared Before: ${escapeHtml(m.full_name)}</strong>
              <span class="returning-badge">Matched by ${escapeHtml(m.matched_by)}</span>
              <div class="cand-meta">
                ${escapeHtml(m.email || "No email")} ${m.phone ? `&bull; ${escapeHtml(m.phone)}` : ""} &bull;
                First seen: <strong>${escapeHtml(firstDate)}</strong> &bull;
                Status: <strong>${escapeHtml(m.interview_status)}</strong>
                ${m.reappear_count > 0 ? `&bull; Total applications: <strong>${m.reappear_count + 1}</strong>` : ""}
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm js-open-existing" data-id="${m.id}">
              Open Profile
            </button>
          </div>
        `;
      })
      .join("");
  } catch (err) {
    showToast(`Check failed: ${err.message}`, "error");
  }
}

// ===========================================================================
// Post-Interview Selection Updates
// ===========================================================================
async function updateCandidateSelection(candidateId, payload) {
  try {
    if (state.useD1) {
      await apiFetch(`/api/candidates/${candidateId}/selection`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, job_id: state.activeJobId }),
      });
    } else {
      const cands = lsGetCands();
      const c = cands.find((item) => Number(item.id) === Number(candidateId));
      if (c) {
        if (payload.is_selected !== undefined) {
          c.is_selected = Boolean(payload.is_selected);
          if (payload.interview_status === undefined) {
            if (c.is_selected) c.interview_status = "Selected";
            else if (c.interview_status === "Selected") c.interview_status = "Not Selected";
          }
        }
        if (payload.interview_status !== undefined) {
          c.interview_status = payload.interview_status;
          if (payload.is_selected === undefined) {
            c.is_selected = c.interview_status === "Selected";
          }
        }
        if (payload.interview_notes !== undefined) {
          c.interview_notes = payload.interview_notes;
        }
        c.updated_at = new Date().toISOString().slice(0, 19);
        lsSaveCands(cands);
      }
    }

    if (payload.is_selected === true) {
      showToast("Candidate marked as SELECTED and saved.", "success");
    } else if (payload.is_selected === false) {
      showToast("Candidate updated to NOT SELECTED.", "info");
    } else {
      showToast("Candidate interview record updated.", "success");
    }
    await loadCandidates();
  } catch (err) {
    showToast(`Update failed: ${err.message}`, "error");
    await loadCandidates();
  }
}

// ===========================================================================
// Structured Bullet-Point CV Formatter
// ===========================================================================
function formatCvAsStructuredHtml(rawText) {
  const cleaned = window.CVEngine.cleanExtractedText(rawText);
  if (!cleaned) {
    return '<div class="muted">No text extracted from this document.</div>';
  }

  const sectionPattern = /^(professional\s+summary|career\s+summary|executive\s+summary|summary|career\s+objective|objective|profile|about\s+me|work\s+experience|professional\s+experience|employment\s+history|experience|internship(?:s)?|technical\s+skills|core\s+skills|core\s+pharma\s+skills|pharmaceutical\s+competencies|key\s+skills|skills|core\s+competencies|areas\s+of\s+expertise|education(?:al)?(?:\s+qualifications?)?|academic\s+qualifications?|projects|key\s+projects|certifications?|achievements?|awards?|publications?|languages?|personal\s+details|interests|hobbies)[:\s-]*$/i;
  const bulletPrefixPattern = /^(?:[•\-*▪●◦▸►➢✓✔]|\d+[.)])\s*/;

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sections = [];
  let current = { title: "Candidate Overview & Contact", items: [] };

  const pushBullet = (text) => {
    const trimmed = text.replace(bulletPrefixPattern, "").trim();
    if (trimmed) current.items.push(trimmed);
  };

  for (const line of lines) {
    const headingCandidate = line.replace(/[:\s-]+$/, "").trim();
    const isAllCapsHeading =
      headingCandidate.length >= 4 &&
      headingCandidate.length <= 42 &&
      /^[A-Z][A-Z &/]+$/.test(headingCandidate) &&
      !headingCandidate.includes("@") &&
      sections.length > 0;

    if (sectionPattern.test(line) || isAllCapsHeading) {
      if (current.items.length > 0) sections.push(current);
      current = {
        title: headingCandidate
          .toLowerCase()
          .replace(/\b\w/g, (ch) => ch.toUpperCase()),
        items: [],
      };
      continue;
    }

    if (bulletPrefixPattern.test(line)) {
      pushBullet(line);
      continue;
    }

    if (current.items.length > 0) {
      const prev = current.items[current.items.length - 1];
      const prevEndsSentence = /[.!?;:]$/.test(prev);
      const startsLowerOrContinuation = /^[a-z0-9(&]/.test(line);
      const isContactBlock = sections.length === 0 && current.items.length <= 3;

      if (!isContactBlock && !prevEndsSentence && startsLowerOrContinuation) {
        current.items[current.items.length - 1] = `${prev} ${line}`;
        continue;
      }
    }

    if (line.length > 140 && /\.\s+[A-Z]/.test(line)) {
      const sentences = line
        .split(/(?<=\.)\s+(?=[A-Z])/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const s of sentences) pushBullet(s);
    } else {
      pushBullet(line);
    }
  }

  if (current.items.length > 0) sections.push(current);

  return sections
    .map(
      (sec) => `
      <div class="cv-section-block">
        <div class="cv-section-title">${escapeHtml(sec.title)}</div>
        <ul class="cv-bullet-list">
          ${sec.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </div>
    `
    )
    .join("");
}

// ===========================================================================
// Candidate Detail Modal
// ===========================================================================
async function openCandidateModal(candidateId) {
  try {
    let c;
    if (state.useD1) {
      const params = state.activeJobId ? `?job_id=${state.activeJobId}` : "";
      const res = await apiFetch(`/api/candidates/${candidateId}${params}`);
      c = res.candidate;
    } else {
      const found = lsGetCands().find((item) => Number(item.id) === Number(candidateId));
      if (!found) throw new Error("Candidate not found.");
      c = window.CVEngine.evaluateCandidate(found, state.activeJob);
    }

    const sc = scoreClasses(c.match_score);
    els.modalCandName.textContent = c.full_name;
    els.modalCandContact.textContent = [c.email, c.phone, c.file_name].filter(Boolean).join("  |  ");

    const statuses = ["Pending", "Shortlisted", "Interviewed", "Selected", "Not Selected", "Rejected"];
    const statusOpts = statuses
      .map((st) => `<option value="${st}" ${c.interview_status === st ? "selected" : ""}>${st}</option>`)
      .join("");

    const historyItems = (c.appearance_history || [])
      .map(
        (h) =>
          `<li><strong>${escapeHtml((h.date || "").replace("T", " "))}</strong> — ${escapeHtml(h.event)} <em>(${escapeHtml(h.file_name)})</em></li>`
      )
      .join("");

    els.candidateModalBody.innerHTML = `
      <div class="interview-panel">
        <div class="interview-controls">
          <label class="checkbox-inline">
            <input type="checkbox" id="detailSelectedCheck" ${c.is_selected ? "checked" : ""} />
            Selected After Interview
          </label>
          <select id="detailStatusSelect" class="select-input">${statusOpts}</select>
          <button type="button" class="btn btn-secondary btn-sm" id="btnDownloadExtractedTxt">Download Extracted CV (.txt)</button>
        </div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Interview Notes &amp; Feedback</label>
        <textarea id="detailNotesInput" class="text-input" rows="2" style="width:100%" placeholder="Add interview score, remarks, notice period, current/expected CTC...">${escapeHtml(c.interview_notes)}</textarea>
        <div style="margin-top:8px;text-align:right;">
          <button id="btnSaveDetailInterview" class="btn btn-primary btn-sm">Save Selection &amp; Notes</button>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-box">
          <h4>Suitability Analysis</h4>
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
            <strong style="font-size:22px;">${c.match_score}%</strong>
            <span class="badge ${sc.badge}">${escapeHtml(c.suitability_label)}</span>
          </div>
          <div>${escapeHtml(c.analysis_summary)}</div>
        </div>
        <div class="detail-box">
          <h4>Extracted Profile</h4>
          <div><strong>Experience:</strong> ${c.experience_years} year(s)</div>
          <div><strong>Education:</strong> ${escapeHtml(c.education)}</div>
          <div><strong>Total Appearances:</strong> ${(c.reappear_count || 0) + 1}</div>
          ${c.linkedin ? `<div><strong>LinkedIn:</strong> <a href="${escapeHtml(c.linkedin)}" target="_blank" rel="noopener">${escapeHtml(c.linkedin)}</a></div>` : ""}
        </div>
      </div>

      <div class="detail-box" style="margin-bottom:14px;">
        <h4>Application &amp; Appearance History</h4>
        <ul class="history-list">${historyItems || "<li>No history recorded.</li>"}</ul>
      </div>

      <div class="detail-box" style="margin-bottom:14px;">
        <h4>Skills Breakdown</h4>
        <div style="margin-bottom:8px;">
          <strong>Matched Required:</strong>
          <div class="chips" style="max-width:none;margin-top:4px;">
            ${(c.matched_required || []).length ? c.matched_required.map((s) => `<span class="chip chip-match">&#10003; ${escapeHtml(s)}</span>`).join("") : '<span class="muted">None</span>'}
          </div>
        </div>
        <div style="margin-bottom:8px;">
          <strong>Missing Required:</strong>
          <div class="chips" style="max-width:none;margin-top:4px;">
            ${(c.missing_required || []).length ? c.missing_required.map((s) => `<span class="chip chip-miss">&times; ${escapeHtml(s)}</span>`).join("") : '<span class="muted">None — meets all required skills!</span>'}
          </div>
        </div>
        <div>
          <strong>All Extracted Skills (${(c.skills || []).length}):</strong>
          <div class="chips" style="max-width:none;margin-top:4px;">
            ${(c.skills || []).map((s) => `<span class="chip chip-extra">${escapeHtml(s)}</span>`).join("") || '<span class="muted">None extracted</span>'}
          </div>
        </div>
      </div>

      <div>
        <div class="cv-details-header">
          <h4>Extracted CV Details</h4>
          <div class="cv-view-toggle">
            <button type="button" class="cv-toggle-btn active" id="btnViewBullets">Structured Bullets</button>
            <button type="button" class="cv-toggle-btn" id="btnViewPlain">Clean Text</button>
          </div>
        </div>
        <div id="cvStructuredBox" class="cv-structured-card">${formatCvAsStructuredHtml(c.raw_text)}</div>
        <div id="cvPlainBox" class="raw-cv-box hidden">${escapeHtml(window.CVEngine.cleanExtractedText(c.raw_text))}</div>
      </div>
    `;

    const chk = document.getElementById("detailSelectedCheck");
    const sel = document.getElementById("detailStatusSelect");
    chk.addEventListener("change", () => {
      sel.value = chk.checked ? "Selected" : "Not Selected";
    });
    sel.addEventListener("change", () => {
      chk.checked = sel.value === "Selected";
    });

    const btnBullets = document.getElementById("btnViewBullets");
    const btnPlain = document.getElementById("btnViewPlain");
    const structuredBox = document.getElementById("cvStructuredBox");
    const plainBox = document.getElementById("cvPlainBox");
    btnBullets.addEventListener("click", () => {
      btnBullets.classList.add("active");
      btnPlain.classList.remove("active");
      structuredBox.classList.remove("hidden");
      plainBox.classList.add("hidden");
    });
    btnPlain.addEventListener("click", () => {
      btnPlain.classList.add("active");
      btnBullets.classList.remove("active");
      plainBox.classList.remove("hidden");
      structuredBox.classList.add("hidden");
    });

    document.getElementById("btnDownloadExtractedTxt").addEventListener("click", () => {
      const blob = new Blob([window.CVEngine.cleanExtractedText(c.raw_text)], {
        type: "text/plain;charset=utf-8",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${c.full_name.replace(/[^a-zA-Z0-9_-]+/g, "_")}_CV.txt`;
      a.click();
    });

    document.getElementById("btnSaveDetailInterview").addEventListener("click", async () => {
      await updateCandidateSelection(c.id, {
        is_selected: chk.checked,
        interview_status: sel.value,
        interview_notes: document.getElementById("detailNotesInput").value,
      });
      closeModal("candidateModal");
    });

    els.candidateModal.classList.remove("hidden");
  } catch (err) {
    showToast(`Could not load candidate details: ${err.message}`, "error");
  }
}

// ===========================================================================
// Job Modal & CSV Export
// ===========================================================================
function openJobModal(job = null) {
  if (job) {
    els.jobModalTitle.textContent = "Edit Pharma Hiring Criteria";
    els.jobFormId.value = job.id;
    els.jobTitle.value = job.title;
    els.jobDept.value = job.department || "";
    els.jobReqSkills.value = (job.required_skills || []).join(", ");
    els.jobPrefSkills.value = (job.preferred_skills || []).join(", ");
    els.jobMinExp.value = job.min_experience ?? 0;
    els.jobKeywords.value = (job.keywords || []).join(", ");
    els.jobDesc.value = job.description || "";
    els.jobShortcutName.value = job.title.split("(")[0].trim();
    els.btnDeleteJob.classList.toggle("hidden", state.jobs.length <= 1);
  } else {
    els.jobModalTitle.textContent = "Create New Pharma Role & Shortcut";
    els.jobFormId.value = "";
    els.jobForm.reset();
    els.jobMinExp.value = 2;
    els.btnDeleteJob.classList.add("hidden");
  }
  state.chipTargetField = "jobReqSkills";
  document.querySelectorAll(".target-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.target === "jobReqSkills");
  });
  renderModalShortcuts();
  renderPharmaChipPicker();
  els.jobModal.classList.remove("hidden");
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.add("hidden");
}

function exportCurrentCsv() {
  const rows = [
    [
      "Rank",
      "Candidate Name",
      "Selected",
      "Interview Status",
      "Returning Applicant",
      "Re-apply Count",
      "Match Score (%)",
      "Suitability",
      "Experience (Years)",
      "Email",
      "Phone",
      "Education",
      "Matched Required Skills",
      "Missing Required Skills",
      "All Extracted Skills",
      "Interview Notes",
      "CV File",
      "First Uploaded At",
    ],
  ];

  state.candidates.forEach((c, i) => {
    const reCount = c.reappear_count || 0;
    rows.push([
      i + 1,
      c.full_name,
      c.is_selected ? "Yes" : "No",
      c.interview_status,
      reCount > 0 ? "Yes" : "No",
      reCount,
      c.match_score,
      c.suitability_label,
      c.experience_years,
      c.email,
      c.phone,
      c.education,
      (c.matched_required || []).join(", "),
      (c.missing_required || []).join(", "),
      (c.skills || []).join(", "),
      c.interview_notes || "",
      c.file_name,
      c.uploaded_at,
    ]);
  });

  const csvString = rows
    .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = (state.activeJob?.title || "pharma_candidates").replace(/[^a-zA-Z0-9_-]+/g, "_");
  a.download = `${slug}_candidates.csv`;
  a.click();
}

// ===========================================================================
// Event Listeners
// ===========================================================================
function bindEvents() {
  els.btnDismissD1Notice.addEventListener("click", () => {
    els.d1NoticeBanner.classList.add("hidden");
  });

  // Dashboard 1-Click Saved Criteria Shortcuts & Save Current Shortcut
  els.dashboardShortcutsList.addEventListener("click", async (e) => {
    const delBtn = e.target.closest(".js-delete-shortcut");
    if (delBtn) {
      e.stopPropagation();
      await deleteShortcutById(Number(delBtn.dataset.id));
      return;
    }
    const pillBtn = e.target.closest(".js-apply-shortcut");
    if (pillBtn) {
      await applyShortcutById(Number(pillBtn.dataset.id));
    }
  });

  els.btnQuickSaveShortcut.addEventListener("click", async () => {
    if (!state.activeJob) return;
    const defaultLabel = state.activeJob.title.split("(")[0].trim();
    const label = prompt("Enter a short button name for this criteria shortcut:", defaultLabel);
    if (!label || !label.trim()) return;
    await saveCriteriaShortcut({
      name: label.trim(),
      title: state.activeJob.title,
      department: state.activeJob.department,
      required_skills: state.activeJob.required_skills,
      preferred_skills: state.activeJob.preferred_skills,
      min_experience: state.activeJob.min_experience,
      keywords: state.activeJob.keywords,
      description: state.activeJob.description,
    });
  });

  // Modal Saved Shortcut Auto-Fill
  els.modalShortcutsList.addEventListener("click", (e) => {
    const fillBtn = e.target.closest(".js-fill-shortcut");
    if (!fillBtn) return;
    const sc = state.shortcuts.find((s) => Number(s.id) === Number(fillBtn.dataset.id));
    if (!sc) return;
    els.jobTitle.value = sc.title;
    els.jobDept.value = sc.department || "";
    els.jobReqSkills.value = (sc.required_skills || []).join(", ");
    els.jobPrefSkills.value = (sc.preferred_skills || []).join(", ");
    els.jobMinExp.value = sc.min_experience ?? 0;
    els.jobKeywords.value = (sc.keywords || []).join(", ");
    els.jobDesc.value = sc.description || "";
    els.jobShortcutName.value = sc.name;
    renderPharmaChipPicker();
    showToast(`Auto-filled "${sc.name}" criteria into form.`, "info");
  });

  // Modal Pharma Skill Chip Picker & Target Switcher
  document.querySelectorAll(".target-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.chipTargetField = btn.dataset.target;
      document.querySelectorAll(".target-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.target === state.chipTargetField);
      });
      renderPharmaChipPicker();
    });
  });

  document.querySelectorAll(".js-chip-field").forEach((inputEl) => {
    inputEl.addEventListener("focus", () => {
      state.chipTargetField = inputEl.id;
      document.querySelectorAll(".target-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.target === state.chipTargetField);
      });
      renderPharmaChipPicker();
    });
    inputEl.addEventListener("input", () => renderPharmaChipPicker());
  });

  els.pharmaCatTabs.addEventListener("click", (e) => {
    const catBtn = e.target.closest(".js-pharma-cat");
    if (!catBtn) return;
    state.activeChipCategoryIdx = Number(catBtn.dataset.idx);
    renderPharmaChipPicker();
  });

  els.pharmaSkillChips.addEventListener("click", (e) => {
    const chipBtn = e.target.closest(".js-pick-skill");
    if (!chipBtn) return;
    toggleSkillInTargetField(chipBtn.dataset.skill);
  });

  // Save as Shortcut button inside Modal
  els.btnSaveAsShortcut.addEventListener("click", async () => {
    const title = els.jobTitle.value.trim();
    const customName = els.jobShortcutName.value.trim() || title.split("(")[0].trim();
    await saveCriteriaShortcut({
      name: customName,
      title,
      department: els.jobDept.value.trim(),
      required_skills: els.jobReqSkills.value,
      preferred_skills: els.jobPrefSkills.value,
      min_experience: Number(els.jobMinExp.value || 0),
      keywords: els.jobKeywords.value,
      description: els.jobDesc.value.trim(),
    });
  });

  // Upload Dropzone
  els.btnBrowseFiles.addEventListener("click", (e) => {
    e.stopPropagation();
    els.cvFileInput.click();
  });
  els.dropZone.addEventListener("click", () => els.cvFileInput.click());
  els.cvFileInput.addEventListener("change", (e) => handleFilesUpload(e.target.files));

  ["dragenter", "dragover"].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.remove("drag-over");
    });
  });
  els.dropZone.addEventListener("drop", (e) => handleFilesUpload(e.dataTransfer.files));

  els.btnDismissErrors.addEventListener("click", () => {
    els.uploadErrorBox.classList.add("hidden");
  });
  els.btnDismissDuplicates.addEventListener("click", () => {
    els.duplicateAlertBox.classList.add("hidden");
  });
  document.body.addEventListener("click", (e) => {
    const existingBtn = e.target.closest(".js-open-existing");
    if (existingBtn) openCandidateModal(Number(existingBtn.dataset.id));
  });

  els.btnDupCheck.addEventListener("click", runQuickHistoryCheck);
  els.dupCheckInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runQuickHistoryCheck();
    }
  });

  els.jobSelect.addEventListener("change", async (e) => {
    const id = Number(e.target.value);
    state.activeJobId = id;
    if (state.useD1) {
      await apiFetch(`/api/jobs/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: true }),
      });
    } else {
      const jobs = lsGetJobs().map((j) => ({ ...j, is_active: j.id === id }));
      lsSaveJobs(jobs);
    }
    await loadJobs(id);
    await loadCandidates();
    showToast(`Re-ranked CVs for "${state.activeJob?.title}"`, "info");
  });

  document.querySelectorAll(".tab-btn, .stat-card").forEach((el) => {
    el.addEventListener("click", () => {
      const view = el.dataset.view;
      if (!view) return;
      state.view = view;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.view === view);
      });
      loadCandidates();
    });
  });

  let searchTimer = null;
  els.searchInput.addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = e.target.value;
      loadCandidates();
    }, 200);
  });

  els.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    loadCandidates();
  });

  els.candidatesBody.addEventListener("change", async (e) => {
    if (e.target.classList.contains("js-select-checkbox")) {
      const id = Number(e.target.dataset.id);
      await updateCandidateSelection(id, { is_selected: e.target.checked });
    } else if (e.target.classList.contains("js-status-select")) {
      const id = Number(e.target.dataset.id);
      await updateCandidateSelection(id, { interview_status: e.target.value });
    }
  });

  els.candidatesBody.addEventListener("click", async (e) => {
    const detailBtn = e.target.closest(".js-open-detail");
    if (detailBtn) {
      openCandidateModal(Number(detailBtn.dataset.id));
      return;
    }
    const deleteBtn = e.target.closest(".js-delete-cand");
    if (deleteBtn) {
      const id = Number(deleteBtn.dataset.id);
      if (!confirm("Delete this candidate record?")) return;
      try {
        if (state.useD1) {
          await apiFetch(`/api/candidates/${id}`, { method: "DELETE" });
        } else {
          lsSaveCands(lsGetCands().filter((c) => Number(c.id) !== id));
        }
        showToast("Candidate deleted.", "info");
        await loadCandidates();
      } catch (err) {
        showToast(err.message, "error");
      }
    }
  });

  els.btnManageJobs.addEventListener("click", () => openJobModal(state.activeJob));
  els.btnNewJob.addEventListener("click", () => openJobModal(null));

  els.jobForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = els.jobFormId.value;
    const payload = {
      title: els.jobTitle.value.trim(),
      department: els.jobDept.value.trim(),
      required_skills: els.jobReqSkills.value,
      preferred_skills: els.jobPrefSkills.value,
      min_experience: Number(els.jobMinExp.value || 0),
      keywords: els.jobKeywords.value,
      description: els.jobDesc.value.trim(),
      is_active: true,
    };

    try {
      let savedId;
      if (state.useD1) {
        if (id) {
          const res = await apiFetch(`/api/jobs/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          savedId = res.job.id;
        } else {
          const res = await apiFetch("/api/jobs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          savedId = res.job.id;
        }
      } else {
        const jobs = lsGetJobs().map((j) => ({ ...j, is_active: false }));
        const formatted = {
          title: payload.title,
          department: payload.department,
          required_skills: lsParseList(payload.required_skills),
          preferred_skills: lsParseList(payload.preferred_skills),
          min_experience: payload.min_experience,
          keywords: lsParseList(payload.keywords),
          description: payload.description,
          is_active: true,
        };
        if (id) {
          const idx = jobs.findIndex((j) => Number(j.id) === Number(id));
          if (idx >= 0) jobs[idx] = { ...jobs[idx], ...formatted };
          savedId = Number(id);
        } else {
          savedId = jobs.reduce((m, j) => Math.max(m, Number(j.id) || 0), 0) + 1;
          jobs.push({ id: savedId, ...formatted, created_at: new Date().toISOString().slice(0, 19) });
        }
        lsSaveJobs(jobs);
      }

      showToast(id ? "Pharma criteria updated — all CVs re-ranked!" : "New Pharma role added!", "success");
      closeModal("jobModal");
      await loadJobs(savedId);
      await loadCandidates();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  els.btnDeleteJob.addEventListener("click", async () => {
    const id = Number(els.jobFormId.value);
    if (!id || !confirm("Delete this job role profile?")) return;
    try {
      if (state.useD1) {
        await apiFetch(`/api/jobs/${id}`, { method: "DELETE" });
      } else {
        const remaining = lsGetJobs().filter((j) => Number(j.id) !== id);
        if (remaining.length && !remaining.some((j) => j.is_active)) remaining[0].is_active = true;
        lsSaveJobs(remaining);
      }
      closeModal("jobModal");
      state.activeJobId = null;
      await loadJobs();
      await loadCandidates();
      showToast("Job profile deleted.", "info");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  els.btnExportCsv.addEventListener("click", exportCurrentCsv);

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.add("hidden");
    });
  });
}

(async function init() {
  bindEvents();
  try {
    await detectBackendMode();
    await loadShortcuts();
    await loadJobs();
    await loadCandidates();
  } catch (err) {
    showToast(`Failed to initialize portal: ${err.message}`, "error");
  }
})();
