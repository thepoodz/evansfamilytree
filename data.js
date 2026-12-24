/* =========================================================
   DATA LOADING, RELATIONSHIP HELPERS & FORMATTING
========================================================== */
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vR5u9QtM6Yf45huvfqvtlqo-e_lSoD8DSFxCBrXRdCVPesqBOmNoEQWTAVKZQg7tVzBLGSRfoR3TqsF/pub?gid=0&single=true&output=csv";

let PEOPLE = [];
let peopleById = {};

// --- LIVE GOOGLE SHEETS CSV LOADER ---
async function loadFamilyData(isManualRefresh = false) {
  const loadingEl = document.getElementById("loading-state");
  const errorEl = document.getElementById("error-state");
  const mapViewport = document.getElementById("map-viewport");
  const bottomBar = document.getElementById("bottom-bar");
  const refreshIcon = document.getElementById("refresh-icon");
  const headerCount = document.getElementById("header-count");

  loadingEl.classList.remove("hidden");
  errorEl.classList.add("hidden");
  mapViewport.classList.add("hidden");
  bottomBar.classList.add("hidden");
  if (isManualRefresh) {
    refreshIcon?.classList.add("animate-spin");
  }

  try {
    const cacheBuster = `&t=${Date.now()}`;
    const response = await fetch(SHEET_CSV_URL + cacheBuster, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status} while fetching sheet`);
    const csvText = await response.text();

    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: h => h.trim().toLowerCase()
    });

    PEOPLE = parsed.data
      .map(row => {
        const clean = v => (v == null ? "" : String(v).trim());
        return {
          id: clean(row.id),
          first_name: clean(row.first_name),
          last_name: clean(row.last_name),
          maiden_name: clean(row.maiden_name),
          birth_date: clean(row.birth_date),
          birth_place: clean(row.birth_place),
          death_date: clean(row.death_date),
          death_place: clean(row.death_place),
          mother_id: clean(row.mother_id),
          father_id: clean(row.father_id),
          spouse_ids: clean(row.spouse_ids),
          photo_url: clean(row.photo_url),
          occupation: clean(row.occupation),
          bio: clean(row.bio),
          notes: clean(row.notes)
        };
      })
      .filter(p => p.id !== "");

    if (PEOPLE.length === 0) throw new Error("No valid rows found in CSV.");

    peopleById = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
    headerCount.textContent = `${PEOPLE.length} People`;

    if (!peopleById[currentSubjectId]) {
      currentSubjectId = peopleById["p01"] ? "p01" : PEOPLE[0].id;
    }

    loadingEl.classList.add("hidden");
    mapViewport.classList.remove("hidden");
    bottomBar.classList.remove("hidden");
    initPanzoom();
    renderHourglass(currentSubjectId);
  } catch (err) {
    console.error("Failed to load family tree CSV:", err);
    loadingEl.classList.add("hidden");
    errorEl.classList.remove("hidden");
    document.getElementById("error-message").textContent =
      `Error: ${err.message}. If testing locally via file://, CORS may block the request — it will load automatically once deployed to Vercel.`;
  } finally {
    refreshIcon?.classList.remove("animate-spin");
  }
}

// --- RELATIONSHIP HELPERS ---
function getPerson(id) {
  return id ? peopleById[id.trim()] || null : null;
}

function compareByAge(a, b) {
  if (!a.birth_date && !b.birth_date) return 0;
  if (!a.birth_date) return 1;
  if (!b.birth_date) return -1;
  return a.birth_date.localeCompare(b.birth_date);
}

function getSpouseEntries(person) {
  if (!person || !person.spouse_ids) return [];
  return person.spouse_ids
    .split(",")
    .map(raw => {
      const [idPart, statusPart] = raw.trim().split(":");
      const p = getPerson(idPart);
      if (!p) return null;
      return {
        person: p,
        status: (statusPart || "married").trim().toLowerCase()
      };
    })
    .filter(Boolean);
}

function getPartnerEntries(person) {
  if (!person) return [];
  const entries = getSpouseEntries(person);
  const seen = new Set(entries.map(e => e.person.id));

  getChildren(person).forEach(child => {
    const otherParentId = child.mother_id === person.id ? child.father_id : child.mother_id;
    const otherParent = getPerson(otherParentId);
    if (otherParent && !seen.has(otherParent.id)) {
      seen.add(otherParent.id);
      entries.push({ person: otherParent, status: "coparent" });
    }
  });

  return entries;
}

function getPartnerStatus(p1, p2) {
  if (!p1 || !p2) return "coparent";
  const match1 = getSpouseEntries(p1).find(e => e.person.id === p2.id);
  if (match1) return match1.status;
  const match2 = getSpouseEntries(p2).find(e => e.person.id === p1.id);
  if (match2) return match2.status;
  return "coparent";
}

function getParents(person) {
  if (!person) return [];
  const list = [];
  const father = getPerson(person.father_id);
  const mother = getPerson(person.mother_id);
  if (father) list.push(father);
  if (mother) list.push(mother);
  return list;
}

function isActivePartnerStatus(status) {
  const s = (status || "married").trim().toLowerCase();
  return !["div", "divorced", "sep", "separated"].includes(s);
}

function getSiblingEntries(person) {
  if (!person) return [];
  const result = [];
  const seen = new Set([person.id]);

  if (person.mother_id || person.father_id) {
    PEOPLE.forEach(p => {
      if (seen.has(p.id)) return;
      const shareMother = Boolean(person.mother_id && p.mother_id === person.mother_id);
      const shareFather = Boolean(person.father_id && p.father_id === person.father_id);

      if (shareMother && shareFather) {
        seen.add(p.id);
        result.push({ person: p, type: "sibling", via: null });
      } else if (shareMother || shareFather) {
        seen.add(p.id);
        const sharedParent = getPerson(shareMother ? person.mother_id : person.father_id);
        result.push({ person: p, type: "halfsibling", via: sharedParent });
      }
    });
  }

  getParents(person).forEach(parent => {
    getPartnerEntries(parent)
      .filter(entry => isActivePartnerStatus(entry.status))
      .forEach(entry => {
        getChildren(entry.person).forEach(stepChild => {
          if (!seen.has(stepChild.id)) {
            seen.add(stepChild.id);
            result.push({ person: stepChild, type: "stepsibling", via: entry.person });
          }
        });
      });
  });

  return result;
}

function getChildren(person) {
  if (!person) return [];
  return PEOPLE.filter(p => p.mother_id === person.id || p.father_id === person.id);
}

function getChildEntries(person) {
  if (!person) return [];
  const result = [];
  const seen = new Set([person.id]);

  getChildren(person).forEach(c => {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      result.push({ person: c, type: "child", via: null });
    }
  });

  getPartnerEntries(person)
    .filter(entry => isActivePartnerStatus(entry.status))
    .forEach(entry => {
      getChildren(entry.person).forEach(stepChild => {
        if (!seen.has(stepChild.id)) {
          seen.add(stepChild.id);
          result.push({ person: stepChild, type: "stepchild", via: entry.person });
        }
      });
    });

  return result;
}

function getGenerationLabel(level, isAncestor, count) {
  if (isAncestor) {
    if (level === 1) return count > 1 ? "Parents" : "Parent";
    if (level === 2) return count > 1 ? "Grandparents" : "Grandparent";
    const greats = "Great-".repeat(level - 2);
    return count > 1 ? `${greats}Grandparents` : `${greats}Grandparent`;
  } else {
    if (level === 1) return count > 1 ? "Children" : "Child";
    if (level === 2) return count > 1 ? "Grandchildren" : "Grandchild";
    const greats = "Great-".repeat(level - 2);
    return count > 1 ? `${greats}Grandchildren` : `${greats}Grandchild`;
  }
}

// --- FORMATTING HELPERS ---
function fullName(p) {
  return `${p.first_name} ${p.last_name}`.trim();
}

function initials(p) {
  const f = (p.first_name || "")[0] || "";
  const l = (p.last_name || "")[0] || "";
  return (f + l).toUpperCase() || "?";
}

function getYear(dateStr) {
  if (!dateStr) return "";
  const match = String(dateStr).match(/\d{4}/);
  return match ? match[0] : "";
}

function lifespan(p) {
  const b = getYear(p.birth_date);
  const d = getYear(p.death_date);
  if (b && d) return `${b} – ${d}`;
  if (b) return `b. ${b}`;
  if (d) return `d. ${d}`;
  return "";
}

function formatDateNice(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
    }
  }
  return dateStr;
}

const AVATAR_PALETTES = [
  "bg-emerald-100 text-emerald-800",
  "bg-teal-100 text-teal-800",
  "bg-amber-100 text-amber-800",
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
  "bg-indigo-100 text-indigo-800",
  "bg-stone-200 text-stone-700"
];
function avatarPalette(id) {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return AVATAR_PALETTES[sum % AVATAR_PALETTES.length];
}