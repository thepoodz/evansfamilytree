/* =========================================================
   HOURGLASS TREE RENDERING, PANZOOM & SVG CONNECTOR LINES
========================================================== */
let pzInstance = null;
let lastPanTime = 0;

function initPanzoom() {
  const container = document.getElementById("hourglass-container");
  if (!container || typeof panzoom !== "function") return;
  if (pzInstance) return;

  pzInstance = panzoom(container, {
    maxZoom: 2.2,
    minZoom: 0.35,
    initialZoom: 1,
    smoothScroll: true,
    bounds: true,
    boundsPadding: 0.2,
    zoomDoubleClickSpeed: 1,
    beforeMouseDown: (e) => {
      if (e.target.closest("button, a, input, select")) {
        return true;
      }
      return false;
    },
    onTouch: (e) => {
      if (e.target.closest("button, a, input, select")) {
        return false;
      }
      return true;
    },
    beforeWheel: (e) => {
      return e.target.closest("#profile-drawer, #search-popup") !== null;
    }
  });

  lastPanTime = 0;
}

function isClickBlockedByDrag() {
  return Date.now() - lastPanTime < 150;
}

function centerOnSubject(smooth = false) {
  const viewport = document.getElementById("map-viewport");
  const container = document.getElementById("hourglass-container");
  const subjectEl = document.getElementById("subject-anchor");
  if (!viewport || !container || !subjectEl || !pzInstance) return;

  const prevTransform = pzInstance.getTransform();
  const prevScale = prevTransform.scale || 1;
  const cRect = container.getBoundingClientRect();
  const sRect = subjectEl.getBoundingClientRect();

  const subjCenterX = (sRect.left - cRect.left + sRect.width / 2) / prevScale;
  const subjCenterY = (sRect.top - cRect.top + sRect.height / 2) / prevScale;

  const vpW = viewport.clientWidth;
  const vpH = viewport.clientHeight;
  const targetScale = 1;

  const targetX = vpW / 2 - subjCenterX * targetScale;
  const targetY = vpH / 2 - subjCenterY * targetScale;

  pzInstance.zoomAbs(0, 0, targetScale);

  if (smooth) {
    pzInstance.smoothMoveTo(targetX, targetY);
  } else {
    pzInstance.moveTo(targetX, targetY);
  }
}

function renderRelationBadge(status, vertical = false) {
  const wrap = document.createElement("div");
  wrap.className = vertical
    ? "flex flex-col items-center justify-center py-1 shrink-0"
    : "flex items-center justify-center px-1.5 py-0.5 shrink-0";

  const line = vertical
    ? `<div class="w-0.5 h-2 bg-slate-300"></div>`
    : `<span class="w-2.5 h-0.5 bg-slate-300"></span>`;

  let badge = "";
  if (status === "married" || !status) {
    badge = `
      <svg class="w-3.5 h-3.5 mx-0.5 fill-rose-400/90" title="Married" viewBox="0 0 24 24">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
      </svg>`;
  } else {
    const labels = {
      sep: "sep.",
      separated: "sep.",
      div: "div.",
      divorced: "div.",
      wid: "wid.",
      widowed: "wid.",
      coparent: "co-parent",
      partner: "partner"
    };
    const text = labels[status] || status;
    badge = `<span class="px-1.5 py-0.5 mx-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap shadow-2xs">${text}</span>`;
  }

  wrap.innerHTML = `${line}${badge}${line}`;
  return wrap;
}

function createNodeCard(person, role = "default", extraBadge = null) {
  const isSubject = role === "subject";
  const isSpouse = role === "spouse";

  const wrapper = document.createElement("div");
  wrapper.className = "relative group w-full";
  wrapper.setAttribute("data-person-id", person.id);
  wrapper.setAttribute("data-role", role);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.onclick = () => {
    if (isClickBlockedByDrag()) return;
    openProfileDrawer(person.id);
  };

  let cardClasses =
    "node-card cursor-pointer text-left rounded-2xl bg-white border flex items-center gap-3 px-3.5 py-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-forest/40 w-full min-h-[84px] h-full ";

  if (isSubject) {
    cardClasses += "border-forest border-2 subject-ring";
  } else if (isSpouse) {
    cardClasses += "border-sage-border hover:border-forest/60 pr-9";
  } else {
    cardClasses += "border-slate-200 hover:border-forest/50 pr-9";
  }

  btn.className = cardClasses;

  const avatarHtml = person.photo_url
    ? `<img src="${person.photo_url}" alt="${fullName(person)}" class="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200" onerror="this.style.display='none'" />`
    : `<div class="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${isSubject ? "bg-forest text-white" : avatarPalette(person.id)}">${initials(person)}</div>`;

  const yearText = lifespan(person);
  const roleTag =
    role === "subject"
      ? `<span class="text-[10px] uppercase tracking-wider font-semibold text-forest">Subject</span>`
      : role === "spouse"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-slate-400">Partner</span>`
      : role === "sibling"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-slate-400">Sibling</span>`
      : role === "halfsibling"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-purple-600/90">Half</span>`
      : role === "stepsibling" || role === "stepchild"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-amber-600/80">Step</span>`
      : role === "stepparent"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-amber-600/80">Step-parent</span>`
      : role === "auntuncle"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-slate-400">Aunt / Uncle</span>`
      : role === "cousin"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-slate-400">Cousin</span>`
      : role === "nibling"
      ? `<span class="text-[10px] uppercase tracking-wider font-medium text-slate-400">Niece / Nephew</span>`
      : "";

  btn.innerHTML = `
    ${avatarHtml}
    <div class="min-w-0 flex-1 flex flex-col justify-center">
      ${roleTag}
      <div class="text-sm font-semibold text-slate-900 leading-tight break-words">
        <div>${person.first_name}</div>
        ${person.last_name ? `<div class="text-slate-700 font-medium">${person.last_name}</div>` : ""}
      </div>
      <div class="text-xs text-slate-500 mt-0.5 truncate">${yearText || (person.occupation || "&nbsp;")}</div>
    </div>
  `;

  wrapper.appendChild(btn);

  if (extraBadge && extraBadge.count > 0) {
    const kidsBtn = document.createElement("button");
    kidsBtn.type = "button";
    kidsBtn.title = `Center on ${person.first_name} to see ${extraBadge.label}`;
    kidsBtn.className =
      "absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-100 hover:bg-sage border border-slate-200/90 text-[10px] font-semibold text-slate-600 hover:text-forest transition cursor-pointer shadow-2xs whitespace-nowrap z-10";
    kidsBtn.textContent = `+${extraBadge.count} ${extraBadge.count === 1 ? "kid" : "kids"}`;
    kidsBtn.onclick = e => {
      e.stopPropagation();
      if (isClickBlockedByDrag()) return;
      centerOnPerson(person.id);
    };
    wrapper.appendChild(kidsBtn);
  }

  if (!isSubject) {
    const centerBtn = document.createElement("button");
    centerBtn.type = "button";
    centerBtn.title = `Center on ${person.first_name}`;
    centerBtn.setAttribute("aria-label", `Center hourglass on ${fullName(person)}`);
    centerBtn.className =
      "absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-forest hover:bg-sage transition cursor-pointer z-10";
    centerBtn.onclick = e => {
      e.stopPropagation();
      if (isClickBlockedByDrag()) return;
      centerOnPerson(person.id);
    };
    centerBtn.innerHTML = `
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    `;
    wrapper.appendChild(centerBtn);
  }

  return wrapper;
}

function createGenerationBand(headerText, rowIndex) {
  const band = document.createElement("section");
  const isGrey = rowIndex % 2 === 1;
  band.className = `gen-band ${isGrey ? "gen-band-grey" : "gen-band-white"}`;

  const header = document.createElement("div");
  header.className = "gen-header text-[11px] font-semibold uppercase tracking-widest text-slate-500";
  header.textContent = headerText;
  band.appendChild(header);

  return band;
}

// =========================================================
// DYNAMIC MULTI-BRANCH SVG CONNECTOR LINES
// =========================================================
function drawConnectorLines() {
  const container = document.getElementById("hourglass-container");
  if (!container) return;

  const oldSvg = document.getElementById("tree-lines-svg");
  if (oldSvg) oldSvg.remove();

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.id = "tree-lines-svg";
  container.prepend(svg);

  const scale = pzInstance ? (pzInstance.getTransform().scale || 1) : 1;
  const cRect = container.getBoundingClientRect();

  const getAnchor = (personId, edge = "bottom") => {
    const el = container.querySelector(`[data-person-id="${personId}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: (r.left - cRect.left + r.width / 2) / scale,
      y: (edge === "bottom" ? r.bottom - cRect.top : r.top - cRect.top) / scale
    };
  };

  const addPath = (d, lineType = "default") => {
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    if (lineType === "step") {
      path.setAttribute("stroke", "#fbbf24");
      path.setAttribute("stroke-width", "2.2");
    } else if (lineType === "half") {
      path.setAttribute("stroke", "#a855f7");
      path.setAttribute("stroke-width", "2.2");
    } else {
      path.setAttribute("stroke", "#cbd5e1");
      path.setAttribute("stroke-width", "2");
    }
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
  };

  const parentLaneMap = new Map();
  const assignLane = (band, pid) => {
    if (!parentLaneMap.has(band)) parentLaneMap.set(band, new Map());
    const bandMap = parentLaneMap.get(band);
    if (!bandMap.has(pid)) {
      bandMap.set(pid, bandMap.size);
    }
    return bandMap.get(pid);
  };

  const visibleCards = container.querySelectorAll("[data-person-id]");
  visibleCards.forEach(cardEl => {
    const childId = cardEl.getAttribute("data-person-id");
    const childRole = cardEl.getAttribute("data-role") || "";
    const child = getPerson(childId);
    if (!child) return;

    const childTop = getAnchor(childId, "top");
    if (!childTop) return;

    const isChildStep = childRole === "stepsibling" || childRole === "stepchild";
    const isChildHalf = childRole === "halfsibling";

    let parentIds = [child.father_id, child.mother_id].filter(Boolean);

    // If a child has multiple visible parents and some are higher up (e.g., subject above partners),
    // only draw the connector line from the lower partner(s) so lines don't cut through cards.
    if (parentIds.length > 1) {
      const parentPositions = parentIds
        .map(pid => ({ pid, pos: getAnchor(pid, "bottom") }))
        .filter(item => item.pos && item.pos.y < childTop.y - 4);

      if (parentPositions.length > 1) {
        const maxY = Math.max(...parentPositions.map(item => item.pos.y));
        parentIds = parentPositions
          .filter(item => maxY - item.pos.y <= 20)
          .map(item => item.pid);
      }
    }

    parentIds.forEach(pid => {
      const parentEl = container.querySelector(`[data-person-id="${pid}"]`);
      const parentBottom = getAnchor(pid, "bottom");
      if (!parentBottom || !parentEl) return;
      if (parentBottom.y >= childTop.y - 4) return;

      const parentRole = parentEl.getAttribute("data-role") || "";
      const isParentStep = parentRole === "stepparent";

      let lineType = "default";
      if (isChildStep || isParentStep) {
        lineType = "step";
      } else if (isChildHalf) {
        lineType = "half";
      }

      const band = cardEl.closest(".gen-band");
      const headerEl = band ? band.querySelector(".gen-header") : null;
      let turnY;
      if (headerEl) {
        const hBottom = (headerEl.getBoundingClientRect().bottom - cRect.top) / scale;
        if (lineType === "step") {
          turnY = hBottom + 16;
        } else if (childRole === "nibling" || childRole === "cousin") {
          const laneIndex = assignLane(band, pid);
          turnY = hBottom + 18 + (laneIndex * 10);
        } else {
          turnY = hBottom + 32;
        }
      } else {
        turnY = childTop.y - (lineType === "step" ? 32 : 16);
      }

      const d = `M ${parentBottom.x} ${parentBottom.y} V ${turnY} H ${childTop.x} V ${childTop.y}`;
      addPath(d, lineType);
    });
  });
}

// =========================================================
// RENDER HOURGLASS
// =========================================================
function renderHourglass(subjectId) {
  const subject = getPerson(subjectId);
  if (!subject) return;

  currentSubjectId = subject.id;
  document.getElementById("focus-label").textContent = fullName(subject);

  const container = document.getElementById("hourglass-container");
  container.innerHTML = "";

  const parents = getParents(subject);
  const siblingEntries = getSiblingEntries(subject);
  const partners = getPartnerEntries(subject);
  const childEntries = getChildEntries(subject);

  let bandIndex = 0;

  // 0+. DYNAMIC ANCESTOR GENERATIONS
  if (parents.length > 0) {
    const ancestorRows = [];
    let currentAncestors = parents;
    const visitedAnc = new Set([subject.id, ...parents.map(p => p.id)]);

    while (currentAncestors.length > 0) {
      const nextAnc = [];
      const nextSeen = new Set();
      currentAncestors.forEach(person => {
        getParents(person).forEach(p => {
          if (!visitedAnc.has(p.id) && !nextSeen.has(p.id)) {
            nextSeen.add(p.id);
            nextAnc.push(p);
          }
        });
      });
      if (nextAnc.length > 0) {
        ancestorRows.push(nextAnc);
        nextAnc.forEach(p => visitedAnc.add(p.id));
      }
      currentAncestors = nextAnc;
    }

    for (let i = ancestorRows.length - 1; i >= 0; i--) {
      const rowPeople = ancestorRows[i];
      const genDepth = i + 2;
      const label = getGenerationLabel(genDepth, true, rowPeople.length);
      const band = createGenerationBand(label, bandIndex++);

      const aRow = document.createElement("div");
      aRow.className = "flex flex-nowrap items-stretch justify-center gap-3";
      rowPeople.forEach(anc => {
        const wrap = document.createElement("div");
        wrap.className = genDepth >= 3 ? "w-[175px] shrink-0 flex" : "w-[185px] shrink-0 flex";
        wrap.appendChild(createNodeCard(anc, "ancestor"));
        aRow.appendChild(wrap);
      });
      band.appendChild(aRow);
      container.appendChild(band);
    }
  }

  // 2. PARENTS ROW
  if (parents.length > 0) {
    const pLabel = treeWidthLevel >= 1
      ? (parents.length > 1 ? "Parents, Aunts & Uncles" : "Parent, Aunts & Uncles")
      : (parents.length > 1 ? "Parents" : "Parent");
    const band = createGenerationBand(pLabel, bandIndex++);

    const parentIds = new Set(parents.map(p => p.id));
    const pGrid = document.createElement("div");
    pGrid.className = "axis-grid items-stretch";

    const pLeft = document.createElement("div");
    pLeft.className = "flex items-stretch justify-end gap-2 pr-2";

    const pCenter = document.createElement("div");
    pCenter.className = "flex items-center justify-center";

    const pRight = document.createElement("div");
    pRight.className = "flex items-stretch justify-start gap-2 pl-2";

    const buildAuntUncleCards = (parent, excludeIds) => {
      const sibs = getSiblingEntries(parent)
        .filter(e => !excludeIds.has(e.person.id) && e.type !== "stepsibling")
        .sort((a, b) => compareByAge(a.person, b.person));
      const frag = document.createDocumentFragment();
      sibs.forEach(entry => {
        const kidsCount = getChildren(entry.person).length;
        const wrap = document.createElement("div");
        wrap.className = "w-[175px] shrink-0 flex opacity-90 pb-2";
        wrap.appendChild(
          createNodeCard(
            entry.person,
            "auntuncle",
            kidsCount > 0 ? { count: kidsCount, label: `${kidsCount} ${kidsCount === 1 ? "child" : "children"}` } : null
          )
        );
        frag.appendChild(wrap);
        excludeIds.add(entry.person.id);
      });
      return frag;
    };

    const renderedInParentRow = new Set([...parentIds]);

    if (parents.length === 2) {
      const p1 = parents[0];
      const p2 = parents[1];
      const p1Steps = getPartnerEntries(p1).filter(e => !parentIds.has(e.person.id));
      const p2Steps = getPartnerEntries(p2).filter(e => !parentIds.has(e.person.id));
      p1Steps.forEach(e => renderedInParentRow.add(e.person.id));
      p2Steps.forEach(e => renderedInParentRow.add(e.person.id));

      if (treeWidthLevel >= 1) {
        const auLeft = buildAuntUncleCards(p1, renderedInParentRow);
        if (auLeft.childNodes.length > 0) {
          pLeft.appendChild(auLeft);
          const sep = document.createElement("div");
          sep.className = "w-3 shrink-0";
          pLeft.appendChild(sep);
        }
      }

      p1Steps.forEach(entry => {
        const spWrap = document.createElement("div");
        spWrap.className = "w-[175px] shrink-0 flex";
        spWrap.appendChild(createNodeCard(entry.person, "stepparent"));
        pLeft.appendChild(spWrap);
        pLeft.appendChild(renderRelationBadge(entry.status, false));
      });
      const w1 = document.createElement("div");
      w1.className = "w-[185px] shrink-0 flex";
      w1.appendChild(createNodeCard(p1, "ancestor"));
      pLeft.appendChild(w1);

      const relStatus = getPartnerStatus(p1, p2);
      pCenter.appendChild(renderRelationBadge(relStatus, false));

      const w2 = document.createElement("div");
      w2.className = "w-[185px] shrink-0 flex";
      w2.appendChild(createNodeCard(p2, "ancestor"));
      pRight.appendChild(w2);

      p2Steps.forEach(entry => {
        pRight.appendChild(renderRelationBadge(entry.status, false));
        const spWrap = document.createElement("div");
        spWrap.className = "w-[175px] shrink-0 flex";
        spWrap.appendChild(createNodeCard(entry.person, "stepparent"));
        pRight.appendChild(spWrap);
      });

      if (treeWidthLevel >= 1) {
        const auRight = buildAuntUncleCards(p2, renderedInParentRow);
        if (auRight.childNodes.length > 0) {
          const sep = document.createElement("div");
          sep.className = "w-3 shrink-0";
          pRight.appendChild(sep);
          pRight.appendChild(auRight);
        }
      }
    } else {
      const p1 = parents[0];
      const p1Steps = getPartnerEntries(p1).filter(e => !parentIds.has(e.person.id));
      p1Steps.forEach(e => renderedInParentRow.add(e.person.id));

      if (treeWidthLevel >= 1) {
        const auLeft = buildAuntUncleCards(p1, renderedInParentRow);
        if (auLeft.childNodes.length > 0) {
          pLeft.appendChild(auLeft);
        }
      }

      const w1 = document.createElement("div");
      w1.className = "w-[185px] shrink-0 flex";
      w1.appendChild(createNodeCard(p1, "ancestor"));
      pCenter.appendChild(w1);

      p1Steps.forEach(entry => {
        pRight.appendChild(renderRelationBadge(entry.status, false));
        const spWrap = document.createElement("div");
        spWrap.className = "w-[175px] shrink-0 flex";
        spWrap.appendChild(createNodeCard(entry.person, "stepparent"));
        pRight.appendChild(spWrap);
      });
    }

    pGrid.appendChild(pLeft);
    pGrid.appendChild(pCenter);
    pGrid.appendChild(pRight);
    band.appendChild(pGrid);
    container.appendChild(band);
  }

  // 3. MIDDLE ROW: SUBJECT, SIBLINGS & (LEVEL 2) COUSINS
  const leftCousins = [];
  const rightCousins = [];
  const seenCousins = new Set([subject.id, ...siblingEntries.map(e => e.person.id)]);

  if (treeWidthLevel >= 2 && parents.length > 0) {
    const collectCousinsForParent = (parent, targetList) => {
      const auntsUncles = getSiblingEntries(parent)
        .filter(e => e.type !== "stepsibling")
        .sort((a, b) => compareByAge(a.person, b.person));
      auntsUncles.forEach(auEntry => {
        getChildren(auEntry.person)
          .sort((a, b) => compareByAge(a, b))
          .forEach(cousin => {
            if (!seenCousins.has(cousin.id)) {
              seenCousins.add(cousin.id);
              targetList.push({ person: cousin, type: "cousin", via: auEntry.person });
            }
          });
      });
    };

    if (parents.length === 2) {
      collectCousinsForParent(parents[0], leftCousins);
      collectCousinsForParent(parents[1], rightCousins);
    } else {
      collectCousinsForParent(parents[0], leftCousins);
    }
  }

  const hasCousins = leftCousins.length > 0 || rightCousins.length > 0;
  const mLabel = hasCousins
    ? (siblingEntries.length > 0 ? "Subject, Siblings & Cousins" : "Subject & Cousins")
    : (siblingEntries.length > 0 ? "Subject & Siblings" : "Subject");
  const mBand = createGenerationBand(mLabel, bandIndex++);

  const mGrid = document.createElement("div");
  mGrid.className = "axis-grid items-start";

  const mLeft = document.createElement("div");
  mLeft.className = "flex flex-nowrap items-start justify-end gap-4 pr-4";

  const mCenter = document.createElement("div");
  mCenter.id = "subject-anchor";
  mCenter.className = "flex flex-col items-center";

  const mRight = document.createElement("div");
  mRight.className = "flex flex-nowrap items-start justify-start gap-4 pl-4";

  const hasAnyViaPill =
    siblingEntries.some(e => e.type === "stepsibling" || e.type === "halfsibling") || hasCousins;

  const leftSiblings = [];
  const rightSiblings = [];
  siblingEntries.forEach(entry => {
    if (subject.birth_date && entry.person.birth_date && entry.person.birth_date < subject.birth_date) {
      leftSiblings.push(entry);
    } else {
      rightSiblings.push(entry);
    }
  });
  leftSiblings.sort((a, b) => compareByAge(a.person, b.person));
  rightSiblings.sort((a, b) => compareByAge(a.person, b.person));

  function buildCousinColumn(entry) {
    const kidsCount = getChildren(entry.person).length;
    const outerWrap = document.createElement("div");
    outerWrap.className = "w-[180px] shrink-0 flex flex-col items-center opacity-90 pb-2";

    if (hasAnyViaPill) {
      const pillSlot = document.createElement("div");
      pillSlot.className = "h-6 mb-1.5 flex items-center justify-center";
      if (entry.via) {
        const tag = document.createElement("button");
        tag.type = "button";
        tag.onclick = () => {
          if (isClickBlockedByDrag()) return;
          openProfileDrawer(entry.via.id);
        };
        tag.className =
          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/90 text-[10px] font-medium text-slate-600 transition cursor-pointer shadow-2xs";
        tag.textContent = `via ${entry.via.first_name}`;
        pillSlot.appendChild(tag);
      }
      outerWrap.appendChild(pillSlot);
    }

    const cardSlot = document.createElement("div");
    cardSlot.className = "w-full flex";
    cardSlot.appendChild(
      createNodeCard(
        entry.person,
        "cousin",
        kidsCount > 0 ? { count: kidsCount, label: `${kidsCount} ${kidsCount === 1 ? "child" : "children"}` } : null
      )
    );
    outerWrap.appendChild(cardSlot);
    return outerWrap;
  }

  function buildSiblingColumn(entry) {
    const sPartners = getPartnerEntries(entry.person);
    const hasMultiple = sPartners.length > 1;

    const outerWrap = document.createElement("div");
    outerWrap.className = (hasMultiple ? "shrink-0" : "w-[205px] shrink-0") + " flex flex-col items-center";

    if (hasAnyViaPill) {
      const pillSlot = document.createElement("div");
      pillSlot.className = "h-6 mb-1.5 flex items-center justify-center";

      if (entry.type === "stepsibling" && entry.via) {
        const tag = document.createElement("button");
        tag.type = "button";
        tag.onclick = () => {
          if (isClickBlockedByDrag()) return;
          openProfileDrawer(entry.via.id);
        };
        tag.className =
          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-[10px] font-medium text-amber-800 transition cursor-pointer shadow-2xs";
        tag.textContent = `via ${entry.via.first_name}`;
        pillSlot.appendChild(tag);
      } else if (entry.type === "halfsibling" && entry.via) {
        const tag = document.createElement("button");
        tag.type = "button";
        tag.onclick = () => {
          if (isClickBlockedByDrag()) return;
          openProfileDrawer(entry.via.id);
        };
        tag.className =
          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200/80 text-[10px] font-medium text-purple-800 transition cursor-pointer shadow-2xs";
        tag.textContent = `via ${entry.via.first_name}`;
        pillSlot.appendChild(tag);
      }

      outerWrap.appendChild(pillSlot);
    }

    const col = document.createElement("div");
    col.className =
      (hasMultiple ? "shrink-0" : "w-full") +
      " flex flex-col items-center p-3.5 rounded-3xl bg-sage/55 border border-sage-border shadow-xs";

    const cardWrap = document.createElement("div");
    cardWrap.className = hasMultiple ? "w-[205px]" : "w-full";
    cardWrap.appendChild(createNodeCard(entry.person, entry.type));
    col.appendChild(cardWrap);

    if (hasMultiple) {
      const partnersRow = document.createElement("div");
      partnersRow.className = "flex flex-nowrap items-stretch justify-center gap-3 mt-1";

      sPartners.forEach(pEntry => {
        const pCol = document.createElement("div");
        pCol.className = "w-[195px] shrink-0 flex flex-col items-center";
        pCol.appendChild(renderRelationBadge(pEntry.status, true));
        const cardSlot = document.createElement("div");
        cardSlot.className = "w-full flex-1 flex";
        cardSlot.appendChild(createNodeCard(pEntry.person, "spouse"));
        pCol.appendChild(cardSlot);
        partnersRow.appendChild(pCol);
      });

      col.appendChild(partnersRow);
    } else if (sPartners.length === 1) {
      col.appendChild(renderRelationBadge(sPartners[0].status, true));
      col.appendChild(createNodeCard(sPartners[0].person, "spouse"));
    }

    outerWrap.appendChild(col);
    return outerWrap;
  }

  if (hasAnyViaPill) {
    const subjectPillSpacer = document.createElement("div");
    subjectPillSpacer.className = "h-6 mb-1.5";
    mCenter.appendChild(subjectPillSpacer);
  }

  const hasMultiplePartners = partners.length > 1;
  const subjectCol = document.createElement("div");
  subjectCol.className = hasMultiplePartners
    ? "shrink-0 flex flex-col items-center p-3.5 rounded-3xl bg-leaf border border-leaf-border shadow-sm"
    : "w-[225px] shrink-0 flex flex-col items-center p-3.5 rounded-3xl bg-leaf border border-leaf-border shadow-sm";

  const subjectCardWrap = document.createElement("div");
  subjectCardWrap.className = hasMultiplePartners ? "w-[215px]" : "w-full";
  subjectCardWrap.appendChild(createNodeCard(subject, "subject"));
  subjectCol.appendChild(subjectCardWrap);

  if (hasMultiplePartners) {
    const partnersRow = document.createElement("div");
    partnersRow.className = "flex flex-nowrap items-stretch justify-center gap-3 mt-1";

    partners.forEach(entry => {
      const pCol = document.createElement("div");
      pCol.className = "w-[205px] shrink-0 flex flex-col items-center";
      pCol.appendChild(renderRelationBadge(entry.status, true));
      const cardSlot = document.createElement("div");
      cardSlot.className = "w-full flex-1 flex";
      cardSlot.appendChild(createNodeCard(entry.person, "spouse"));
      pCol.appendChild(cardSlot);
      partnersRow.appendChild(pCol);
    });

    subjectCol.appendChild(partnersRow);
  } else {
    partners.forEach(entry => {
      subjectCol.appendChild(renderRelationBadge(entry.status, true));
      subjectCol.appendChild(createNodeCard(entry.person, "spouse"));
    });
  }

  leftCousins.forEach(e => mLeft.appendChild(buildCousinColumn(e)));
  if (leftCousins.length > 0 && leftSiblings.length > 0) {
    const sep = document.createElement("div");
    sep.className = "w-4 shrink-0";
    mLeft.appendChild(sep);
  }
  leftSiblings.forEach(e => mLeft.appendChild(buildSiblingColumn(e)));

  mCenter.appendChild(subjectCol);

  rightSiblings.forEach(e => mRight.appendChild(buildSiblingColumn(e)));
  if (rightSiblings.length > 0 && rightCousins.length > 0) {
    const sep = document.createElement("div");
    sep.className = "w-4 shrink-0";
    mRight.appendChild(sep);
  }
  rightCousins.forEach(e => mRight.appendChild(buildCousinColumn(e)));

  mGrid.appendChild(mLeft);
  mGrid.appendChild(mCenter);
  mGrid.appendChild(mRight);
  mBand.appendChild(mGrid);
  container.appendChild(mBand);

  // 4+. DYNAMIC DESCENDANT GENERATIONS
  const firstGenEntries = childEntries.slice();
  const firstGenSeen = new Set(firstGenEntries.map(e => e.person.id));
  let hasNiblings = false;

  if (treeWidthLevel >= 1) {
    siblingEntries.forEach(sibEntry => {
      getChildren(sibEntry.person).forEach(nib => {
        if (!firstGenSeen.has(nib.id)) {
          firstGenSeen.add(nib.id);
          hasNiblings = true;
          firstGenEntries.push({ person: nib, type: "nibling", via: sibEntry.person });
        }
      });
    });
  }

  // Check if the subject has biological children with more than one partner
  const subjectCoParentIds = new Set();
  firstGenEntries.forEach(e => {
    if (e.type === "child") {
      const otherId = e.person.mother_id === subject.id ? e.person.father_id : e.person.mother_id;
      if (otherId) subjectCoParentIds.add(otherId);
    }
  });
  const hasMultipleCoParents = subjectCoParentIds.size > 1;

  if (firstGenEntries.length > 0) {
    let currentGen = firstGenEntries.sort((a, b) => compareByAge(a.person, b.person));
    let genDepth = 1;
    const visitedDesc = new Set([subject.id]);

    while (currentGen.length > 0) {
      currentGen.forEach(e => visitedDesc.add(e.person.id));

      const genLabel =
        genDepth === 1 && hasNiblings
          ? "Children, Nieces & Nephews"
          : getGenerationLabel(genDepth, false, currentGen.length);
      const dBand = createGenerationBand(genLabel, bandIndex++);

      const hasAnyPillInRow = currentGen.some(
        e =>
          e.type === "stepchild" ||
          e.type === "nibling" ||
          (genDepth === 1 && hasMultipleCoParents && e.type === "child")
      );

      const genRow = document.createElement("div");
      genRow.className = "flex flex-nowrap items-start justify-center gap-4";

      const nextGen = [];
      const nextSeen = new Set();

      currentGen.forEach(entry => {
        const person = entry.person;
        const pPartners = getPartnerEntries(person);

        const outerWrap = document.createElement("div");
        outerWrap.className = "w-[210px] shrink-0 flex flex-col items-center";

        if (hasAnyPillInRow) {
          const pillSlot = document.createElement("div");
          pillSlot.className = "h-6 mb-1.5 flex items-center justify-center";

          // Determine the "via" parent for children when subject has multiple co-parents
          let childViaParent = null;
          if (genDepth === 1 && hasMultipleCoParents && entry.type === "child") {
            const otherId = person.mother_id === subject.id ? person.father_id : person.mother_id;
            childViaParent = getPerson(otherId);
          }

          if (entry.type === "stepchild" && entry.via) {
            const tag = document.createElement("button");
            tag.type = "button";
            tag.onclick = () => {
              if (isClickBlockedByDrag()) return;
              openProfileDrawer(entry.via.id);
            };
            tag.className =
              "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-[10px] font-medium text-amber-800 transition cursor-pointer shadow-2xs";
            tag.textContent = `via ${entry.via.first_name}`;
            pillSlot.appendChild(tag);
          } else if (entry.type === "nibling" && entry.via) {
            const tag = document.createElement("button");
            tag.type = "button";
            tag.onclick = () => {
              if (isClickBlockedByDrag()) return;
              openProfileDrawer(entry.via.id);
            };
            tag.className =
              "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/90 text-[10px] font-medium text-slate-600 transition cursor-pointer shadow-2xs";
            tag.textContent = `via ${entry.via.first_name}`;
            pillSlot.appendChild(tag);
          } else if (childViaParent) {
            const tag = document.createElement("button");
            tag.type = "button";
            tag.onclick = () => {
              if (isClickBlockedByDrag()) return;
              openProfileDrawer(childViaParent.id);
            };
            tag.className =
              "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/90 text-[10px] font-medium text-slate-600 transition cursor-pointer shadow-2xs";
            tag.textContent = `via ${childViaParent.first_name}`;
            pillSlot.appendChild(tag);
          }
          outerWrap.appendChild(pillSlot);
        }

        const unit = document.createElement("div");
        unit.className =
          "w-full flex flex-col items-center p-3.5 rounded-3xl bg-sage/55 border border-sage-border shadow-xs" +
          (entry.type === "nibling" ? " opacity-90" : "");

        const cardRole =
          entry.type === "stepchild" ? "stepchild" : entry.type === "nibling" ? "nibling" : "descendant";
        unit.appendChild(createNodeCard(person, cardRole));
        pPartners.forEach(pEntry => {
          unit.appendChild(renderRelationBadge(pEntry.status, true));
          unit.appendChild(createNodeCard(pEntry.person, "spouse"));
        });

        outerWrap.appendChild(unit);
        genRow.appendChild(outerWrap);

        if (entry.type !== "nibling") {
          getChildEntries(person)
            .sort((a, b) => compareByAge(a.person, b.person))
            .forEach(k => {
              if (!visitedDesc.has(k.person.id) && !nextSeen.has(k.person.id)) {
                nextSeen.add(k.person.id);
                nextGen.push(k);
              }
            });
        }
      });

      dBand.appendChild(genRow);
      container.appendChild(dBand);
      currentGen = nextGen;
      genDepth++;
    }
  }

  if (pzInstance) {
    pzInstance.zoomAbs(0, 0, 1);
  }

  requestAnimationFrame(() => {
    drawConnectorLines();
    requestAnimationFrame(() => {
      centerOnSubject(false);
    });
  });
}
