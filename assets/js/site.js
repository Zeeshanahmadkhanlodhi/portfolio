/* Moving Boundary front + page tools. No network calls. */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) document.documentElement.classList.add("reduce");

  function mobile() { return window.matchMedia("(max-width: 800px)").matches; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function setFit() {
    var f = Math.min(1, window.innerWidth / 1440, window.innerHeight / 900);
    document.documentElement.style.setProperty("--fit", String(f));
  }
  setFit();
  var rsCases = [];
  window.addEventListener("resize", function () {
    rsCases.forEach(function (c) { c.key = null; });
    ivKey = null;
    setFit();
    paintAll();
  });

  /* ---------- hero slider ---------- */
  var hero = document.getElementById("top");
  var heroHandle = document.getElementById("hero-handle");
  var heroDate = document.getElementById("hero-date");
  var HERO = [
    { d: "Jan 2019", long: "January 2019", t: "Geo Solutions, first production role" },
    { d: "Mar 2024", long: "March 2024", t: "Lead Developer at Elite Office Corps" },
    { d: "Oct 2024", long: "October 2024", t: "IEEE HOLM paper shipped" },
    { d: "Jun 2025", long: "June 2025", t: "RecruitSy shipped" },
    { d: "Aug 2025", long: "August 2025", t: "MSc completed" },
    { d: "Dec 2026", long: "December 2026", t: "now" }
  ];
  var heroK = 5;

  function heroPos(k) {
    if (mobile()) {
      var end = window.matchMedia("(max-width: 430px)").matches ? 640 : 676;
      return 72 + k * (end - 72) / 5;
    }
    return 48 + k * (920 - 48) / 5;
  }
  function paintHero(k, snap, skipSides) {
    heroK = clamp(k, 0, 5);
    hero.classList.toggle("is-snap", !!snap && !reduce);
    var pos = heroPos(heroK) + "px";
    if (mobile()) hero.style.setProperty("--y", pos);
    else hero.style.setProperty("--x", pos);
    heroDate.textContent = HERO[heroK].d + (heroK === 5 ? " · now" : "");
    heroHandle.setAttribute("aria-valuenow", String(heroK));
    heroHandle.setAttribute("aria-valuetext", HERO[heroK].long + ": " + HERO[heroK].t);
    hero.querySelectorAll("[data-at]").forEach(function (el) {
      var future = +el.getAttribute("data-at") > heroK;
      el.classList.toggle("is-future", future);
      if (future) el.setAttribute("aria-hidden", "true");
      else el.removeAttribute("aria-hidden");
    });
    hero.querySelectorAll(".tk[data-i]").forEach(function (tk) {
      var i = +tk.getAttribute("data-i");
      tk.classList.toggle("on", i <= heroK);
      tk.classList.toggle("cur", i === heroK);
    });
    if (!skipSides) placeHeroSides();
  }
  function placeHeroSides() {
    var sideL = hero.querySelector(".side.l");
    var sideR = hero.querySelector(".side.r");
    if (!sideL || !sideR) return;
    [sideL, sideR].forEach(function (el) {
      el.style.top = "";
      el.style.left = "";
      el.style.right = "";
      el.style.width = "";
      el.style.whiteSpace = "";
      el.style.visibility = "";
    });
    if (mobile()) placeMobileSides(sideL, sideR);
    else placeDesktopSides(sideL, sideR);
  }
  function labelFits(box, obstacles) {
    return !obstacles.some(function (o) { return boxesHit(box, o); });
  }
  function boxesHit(a, b) {
    if (!a || !b || a.w < 2 || a.h < 2 || b.w < 2 || b.h < 2) return false;
    return !(a.r <= b.l + 1 || a.l >= b.r - 1 || a.b <= b.t + 1 || a.t >= b.b - 1);
  }
  function inkBoxes(el) {
    if (!el || el.closest(".is-future")) return [];
    var s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return [];
    var range = document.createRange();
    range.selectNodeContents(el);
    return Array.prototype.filter.call(range.getClientRects(), function (r) {
      return r.width > 1 && r.height > 1;
    }).map(function (r) {
      return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
    });
  }
  function settledObstacles() {
    var nodes = hero.querySelectorAll("[data-at]");
    nodes.forEach(function (el) { el.style.transition = "none"; });
    void hero.offsetWidth;
    var boxes = heroObstacles();
    nodes.forEach(function (el) { el.style.transition = ""; });
    return boxes;
  }
  function placeDesktopSides(sideL, sideR) {
    var x = heroPos(heroK);
    var lw = sideL.offsetWidth;
    var rw = sideR.offsetWidth;
    var lh = sideL.offsetHeight;
    var rh = sideR.offsetHeight;
    var stage = hero.getBoundingClientRect();
    var stageW = hero.offsetWidth || stage.width || 1;
    var fit = stage.width / stageW || 1;
    function view(b) {
      return {
        l: stage.left + b.l * fit,
        r: stage.left + b.r * fit,
        t: stage.top + b.t * fit,
        b: stage.top + b.b * fit,
        w: (b.r - b.l) * fit,
        h: (b.b - b.t) * fit
      };
    }
    var boxL = view({ l: x - 20 - lw, r: x - 20, t: 54, b: 54 + lh });
    var boxR = view({ l: x + 20, r: x + 20 + rw, t: 54, b: 54 + rh });
    var obstacles = settledObstacles();
    var leftOk = lw + 24 <= x && labelFits(boxL, obstacles) && !boxesHit(boxL, boxR);
    var rightOk = rw + 24 <= stageW - x && labelFits(boxR, obstacles);
    sideL.style.visibility = leftOk ? "visible" : "hidden";
    sideR.style.visibility = rightOk ? "visible" : "hidden";
  }
  function placeMobileSides(sideL, sideR) {
    var y = heroPos(heroK);
    var stage = hero.getBoundingClientRect();
    function at(el, top) {
      var w = el.offsetWidth;
      var h = el.offsetHeight;
      var right = stage.right - 12;
      return { l: right - w, r: right, t: stage.top + top, b: stage.top + top + h, w: w, h: h };
    }
    var boxL = at(sideL, Math.max(58, y - 52));
    var boxR = at(sideR, y + 28);
    var handle = heroHandle.getBoundingClientRect();
    var handleBox = {
      l: handle.left, r: handle.right, w: handle.width, h: handle.height,
      t: stage.top + y - handle.height / 2,
      b: stage.top + y + handle.height / 2
    };
    var proj = hero.querySelector(".proj");
    var projBox = proj ? {
      l: stage.left + 20,
      r: stage.right - 120,
      t: stage.top + y + 64,
      b: stage.top + y + 64 + proj.offsetHeight,
      w: stage.width - 140,
      h: proj.offsetHeight
    } : null;
    var obstacles = settledObstacles();
    if (projBox) obstacles.push(projBox);
    obstacles.push(handleBox);
    var inside = function (b) {
      return b.l >= stage.left - 1 && b.r <= stage.right + 1 && b.t >= stage.top - 1;
    };
    var leftOk = inside(boxL) && labelFits(boxL, obstacles) && !boxesHit(boxL, boxR);
    var rightOk = inside(boxR) && labelFits(boxR, obstacles);
    sideL.style.visibility = leftOk ? "visible" : "hidden";
    sideR.style.visibility = rightOk ? "visible" : "hidden";
  }
  function heroObstacles() {
    var sels = [".mark", ".name", ".role", "#menu-btn", ".top nav a", ".out", ".paper", ".out .lab", ".out .num", ".out .vs", ".out p", ".paper .plab", ".paper img", ".paper figcaption", ".foot-eq"];
    var out = [];
    sels.forEach(function (sel) {
      hero.querySelectorAll(sel).forEach(function (el) {
        if (sel === "#menu-btn" || sel === ".paper img" || sel === ".top nav a" || sel === ".out" || sel === ".paper") {
          if (el.closest(".is-future")) return;
          var s = getComputedStyle(el);
          if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return;
          var r = el.getBoundingClientRect();
          if (r.width > 1 && r.height > 1) out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height });
        } else inkBoxes(el).forEach(function (b) { out.push(b); });
      });
    });
    return out;
  }
  function stepHero(e) {
    var next = heroK;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next++;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next--;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 5;
    else return;
    e.preventDefault();
    paintHero(next, true);
  }
  heroHandle.addEventListener("keydown", stepHero);

  var dragging = null;
  function pointerDown(e, kind) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.cancelable) e.preventDefault();
    dragging = { kind: kind, id: e.pointerId, x: e.clientX, y: e.clientY, k: heroK, p: ivoteP, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.currentTarget.focus) e.currentTarget.focus({ preventScroll: true });
  }
  document.addEventListener("dragstart", function (e) {
    if (dragging) e.preventDefault();
  });
  heroHandle.addEventListener("pointerdown", function (e) { pointerDown(e, "hero"); });
  window.addEventListener("pointermove", function (e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    dragging.moved = true;
    if (dragging.kind === "hero") {
      var span = mobile() ? (676 - 72) : (920 - 48);
      var delta = mobile() ? (e.clientY - dragging.y) : (e.clientX - dragging.x);
      var fit = 1;
      if (!mobile()) {
        var rect = hero.getBoundingClientRect();
        fit = rect.width / (hero.offsetWidth || rect.width) || 1;
      }
      var k = clamp(Math.round(dragging.k + delta / ((span / 5) * fit)), 0, 5);
      paintHero(k, false);
    } else if (dragging.kind === "ivote") {
      var win = document.getElementById("iv-win");
      var rect = win.getBoundingClientRect();
      var p = clamp((e.clientX - rect.left - 20) / (rect.width - 40), 0, 1);
      paintIvote(p, false);
    }
  });
  window.addEventListener("pointerup", function (e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    if (dragging.kind === "ivote" && dragging.moved) {
      var visuals = [0, 0.5, 1];
      var v = Math.sqrt(clamp(ivoteP, 0, 1));
      var nearest = visuals[0];
      visuals.forEach(function (n) { if (Math.abs(n - v) < Math.abs(nearest - v)) nearest = n; });
      paintIvote(nearest * nearest, true);
      dismissHint();
    }
    dragging = null;
  });

  /* ---------- scroll cases ---------- */
  var iv = document.getElementById("ivote");
  var ivScrub = document.getElementById("ivote-scrub");
  var ivoteP = 0;
  var ivMode = "scroll";
  var ivKey = null;

  function scrubProgress(el) {
    if (!el) return 0;
    var rect = el.getBoundingClientRect();
    var total = el.offsetHeight - window.innerHeight;
    if (total <= 0) return 1;
    return clamp(-rect.top / total, 0, 1);
  }
  function monthFromProgress(p) {
    if (p >= 0.98) return 4;
    return Math.min(3, Math.floor(clamp(p, 0, 1) * 4 + 0.01));
  }
  function ivStepFromProgress(p) {
    if (p >= 0.98) return 2;
    return Math.min(1, Math.floor(Math.sqrt(clamp(p, 0, 1)) * 2 + 0.01));
  }
  function currentIvStep() {
    if (ivKey !== null) return ivKey;
    return ivStepFromProgress(ivoteP);
  }
  function scrollToProgress(el, p) {
    var total = el.offsetHeight - window.innerHeight;
    var top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + total * p, behavior: reduce ? "auto" : "smooth" });
  }

  function layoutRsMobile(stage, preId, outId) {
    var notes = stage.querySelector(".rs-notes");
    var pre = document.getElementById(preId);
    var out = document.getElementById(outId);
    var future = stage.querySelector(".future");
    if (pre) pre.style.top = "";
    if (out) out.style.top = "";
    if (future) future.style.top = "";
    stage.style.minHeight = "";
    stage.querySelectorAll(".tk[data-p]").forEach(function (tk) { tk.style.top = ""; });
    if (!notes || !pre || !out) return 1340;
    var notesBottom = notes.offsetTop + notes.offsetHeight;
    var preTop = Math.max(1072, notesBottom + 36);
    pre.style.top = preTop + "px";
    out.style.top = preTop + "px";
    var blockBottom = preTop + Math.max(pre.offsetHeight, out.offsetHeight);
    var end = Math.max(1340, blockBottom + 28);
    var futureTop = Math.max(1420, end + 72);
    if (future) {
      future.style.top = futureTop + "px";
      stage.style.minHeight = Math.max(1680, futureTop + future.offsetHeight + 80) + "px";
    } else {
      stage.style.minHeight = Math.max(1680, end + 80) + "px";
    }
    if (end > 1340) {
      stage.querySelectorAll(".tk[data-p]").forEach(function (tk) {
        var at = 248 + (end - 248) * Math.sqrt(+tk.getAttribute("data-p"));
        tk.style.top = Math.round(at) + "px";
      });
    }
    return end;
  }
  function clearRsMobileLayout(stage, preId, outId) {
    var pre = document.getElementById(preId);
    var out = document.getElementById(outId);
    var future = stage.querySelector(".future");
    if (pre) pre.style.top = "";
    if (out) out.style.top = "";
    if (future) future.style.top = "";
    stage.style.minHeight = "";
    stage.querySelectorAll(".tk[data-p]").forEach(function (tk) { tk.style.top = ""; });
  }
  function paintRsCase(c, p, step) {
    var rs = c.stage;
    if (!rs) return;
    var mob = mobile();
    var A = mob ? 248 : 48;
    var B = mob ? layoutRsMobile(rs, c.preId, c.outId) : 1184;
    if (!mob) clearRsMobileLayout(rs, c.preId, c.outId);
    var month = (typeof step === "number") ? step : monthFromProgress(p);
    if (c.mode === "before") month = 0;
    if (c.mode === "after") month = 4;
    var landed = month >= 4;
    var visual = (typeof step === "number") ? step / 4 : p;
    if (c.mode === "before") visual = 0;
    if (c.mode === "after") visual = 1;
    var x = (c.mode === "after") ? B : (c.mode === "before") ? A : lerp(A, B, Math.sqrt(clamp(visual, 0, 1)));
    rs.style.setProperty(mob ? "--y" : "--x", x + "px");
    rs.classList.toggle("is-landed", landed);
    rs.querySelectorAll(".ln").forEach(function (n) {
      var pos = { x: 0, y: 0 }, node = n;
      while (node && node !== rs) {
        pos.x += node.offsetLeft;
        pos.y += node.offsetTop;
        node = node.offsetParent;
      }
      var passed = mob ? (pos.y + 10 < x) : (pos.x + 40 < x);
      n.classList.toggle("spent", passed);
    });
    var dateEl = document.getElementById(c.dateId);
    if (dateEl) dateEl.textContent = landed ? c.landedHandle : c.progressHandle(month);
    var handle = document.getElementById(c.handleId);
    if (handle) {
      handle.setAttribute("aria-valuenow", String(month));
      handle.setAttribute("aria-valuetext", landed ? c.landedAria : c.progressAria(month));
    }
    rs.querySelectorAll(".tk[data-p]").forEach(function (tk) {
      tk.classList.toggle("on", +tk.getAttribute("data-p") <= visual + 0.02 || landed);
    });
    var gap = document.getElementById(c.gapId);
    if (gap) gap.classList.toggle("is-hidden", x < (mob ? 500 : 400));
  }
  function rsProgressForCase(c) {
    if (c.key !== null) return c.key;
    return monthFromProgress(mobile() ? scrubProgress(c.stage) : scrubProgress(c.scrub));
  }
  function paintRsCaseAuto(c) {
    if (reduce || c.mode !== "scroll") paintRsCase(c, c.mode === "before" ? 0 : 1);
    else if (c.key !== null) paintRsCase(c, c.key / 4, c.key);
    else paintRsCase(c, mobile() ? scrubProgress(c.stage) : scrubProgress(c.scrub));
  }
  function initRsCase(cfg) {
    var c = {
      stage: document.getElementById(cfg.stageId),
      scrub: document.getElementById(cfg.scrubId),
      preId: cfg.preId,
      outId: cfg.outId,
      gapId: cfg.gapId,
      dateId: cfg.dateId,
      handleId: cfg.handleId,
      baId: cfg.baId,
      landedHandle: cfg.landedHandle,
      landedAria: cfg.landedAria,
      progressHandle: cfg.progressHandle,
      progressAria: cfg.progressAria,
      mode: "scroll",
      key: null,
      near: false
    };
    if (!c.stage || !c.scrub) return;
    rsCases.push(c);
    var handle = document.getElementById(c.handleId);
    if (handle) {
      handle.addEventListener("keydown", function (e) {
        var cur = rsProgressForCase(c);
        if (c.key !== null) cur = c.key;
        var next = cur;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") next = Math.min(4, cur + 1);
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = Math.max(0, cur - 1);
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = 4;
        else return;
        e.preventDefault();
        c.key = next;
        c.near = false;
        c.mode = "scroll";
        paintRsCase(c, next / 4, next);
        if (!(mobile() || reduce)) scrollToProgress(c.scrub, next / 4);
      });
    }
    var box = document.getElementById(c.baId);
    if (box) {
      if (reduce) box.hidden = false;
      box.querySelectorAll("button").forEach(function (btn) {
        btn.addEventListener("click", function () {
          box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
          btn.setAttribute("aria-pressed", "true");
          c.key = null;
          c.mode = btn.getAttribute("data-ba");
          paintRsCase(c, c.mode === "before" ? 0 : 1);
        });
      });
    }
  }
  initRsCase({
    stageId: "adventemr",
    scrubId: "adventemr-scrub",
    preId: "ae-pre",
    outId: "ae-out",
    gapId: "ae-gap",
    dateId: "ae-date",
    handleId: "ae-handle",
    baId: "ae-ba",
    landedHandle: "Now · building",
    landedAria: "Now: platform capabilities shipping",
    progressHandle: function (m) { return "Phase " + m; },
    progressAria: function (m) { return "Phase " + m + " of 4: building AdventEMR"; }
  });
  initRsCase({
    stageId: "voiced",
    scrubId: "voiced-scrub",
    preId: "vd-pre",
    outId: "vd-out",
    gapId: "vd-gap",
    dateId: "vd-date",
    handleId: "vd-handle",
    baId: "vd-ba",
    landedHandle: "TestFlight · building",
    landedAria: "TestFlight: social platform capabilities shipping",
    progressHandle: function (m) { return "Phase " + m; },
    progressAria: function (m) { return "Phase " + m + " of 4: building Voiced"; }
  });
  initRsCase({
    stageId: "recruitsy",
    scrubId: "work",
    preId: "rs-pre",
    outId: "rs-out",
    gapId: "rs-gap",
    dateId: "rs-date",
    handleId: "rs-handle",
    baId: "rs-ba",
    landedHandle: "Jun 2025 · launched",
    landedAria: "June 2025: launched",
    progressHandle: function (m) { return "Month " + m; },
    progressAria: function (m) { return "Month " + m + " of 4: building"; }
  });

  var IV_COPY = [
    { label: "Brief", text: "Brief: the voting app is still a note" },
    { label: "Jul 2023", text: "July 2023: Android 1.0.9 on Google Play" },
    { label: "Shipped", text: "Shipped: 5,000+ registered users in the first 3 months" }
  ];
  var IV_MOBILE_CAP = [
    "",
    "<div class=\"lab\">Sign-in</div><p class=\"cap\">Android 1.0.9, July 2023.</p>",
    "<div class=\"lab\">Store listing</div><q>Voter app: Easy voting, info, reporting.</q><p class=\"cap\">“iVote Official” description on Google Play.</p>"
  ];

  function paintIvote(p, snap, step) {
    ivoteP = clamp(p, 0, 1);
    var mob = mobile();
    var idx = (typeof step === "number") ? step : ivStepFromProgress(ivoteP);
    if (ivMode === "after") idx = 2;
    if (ivMode === "before") idx = 0;
    var landed = idx >= 2;
    if (ivMode === "after") { landed = true; }
    if (ivMode === "before") { landed = false; ivoteP = 0; }
    var x;
    if (mob) {
      var win = document.getElementById("iv-win");
      var w = win ? win.clientWidth : 390;
      var L = 20, R = w - 20;
      if (ivMode === "after") x = R;
      else if (ivMode === "before") x = L;
      else x = lerp(L, R, Math.sqrt(ivoteP));
      iv.style.setProperty("--x", x + "px");
      var notes = document.getElementById("iv-notes");
      if (notes) notes.style.width = Math.max(0, R - x - 28) + "px";
      var shipCap = document.getElementById("iv-shipcap");
      if (shipCap) {
        if (idx >= 1 && !landed && IV_MOBILE_CAP[idx]) {
          shipCap.innerHTML = IV_MOBILE_CAP[idx];
          shipCap.hidden = false;
        } else {
          shipCap.hidden = true;
        }
      }
    } else {
      var L2 = 48, R2 = 1392;
      if (ivMode === "after") x = R2;
      else if (ivMode === "before") x = L2;
      else x = lerp(L2, R2, Math.sqrt(ivoteP));
      iv.style.setProperty("--x", x + "px");
      iv.querySelectorAll(".iv-col").forEach(function (col) {
        var right = +col.getAttribute("data-right");
        var ship = x >= right - 1 || (landed && col.classList.contains("is-outcome"));
        col.classList.toggle("is-shipped", ship);
      });
    }
    iv.classList.toggle("is-landed", landed || ivoteP >= 0.98);
    var handle = document.getElementById("iv-handle");
    var date = document.getElementById("iv-date");
    if (date) date.textContent = landed ? "Jul 2023 · shipped" : IV_COPY[idx].label;
    if (handle) {
      handle.setAttribute("aria-valuenow", String(idx));
      handle.setAttribute("aria-valuetext", IV_COPY[idx].text);
    }
    var grabNow = document.getElementById("iv-grab");
    if (grabNow) {
      grabNow.setAttribute("aria-valuenow", String(idx));
      grabNow.setAttribute("aria-valuetext", IV_COPY[idx].text);
    }
    var now = document.getElementById("iv-now");
    if (now) now.textContent = landed ? "Jul 2023 · shipped" : IV_COPY[idx].label;
    iv.classList.toggle("is-snap", !!snap && !reduce);
  }

  function paintAll() {
    paintHero(heroK, false);
    rsCases.forEach(paintRsCaseAuto);
    if (reduce || ivMode !== "scroll") paintIvote(ivMode === "before" ? 0 : 1, false);
    else if (mobile()) paintIvote(ivoteP, false, ivKey === null ? undefined : ivKey);
    else if (ivKey !== null) paintIvote([0, 0.25, 1][ivKey], false, ivKey);
    else paintIvote(scrubProgress(ivScrub), false);
  }

  var ivHandle = document.getElementById("iv-handle");
  var grab = document.getElementById("iv-grab");
  function ivKeys(e) {
    var cur = currentIvStep();
    var next = cur;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = Math.min(2, cur + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = Math.max(0, cur - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 2;
    else return;
    e.preventDefault();
    ivKey = next;
    ivNear = false;
    ivMode = "scroll";
    var visual = [0, 0.5, 1][next];
    dismissHint();
    paintIvote(visual * visual, true, ivKey);
    if (!(mobile() || reduce)) scrollToProgress(ivScrub, visual * visual);
  }
  if (ivHandle) ivHandle.addEventListener("keydown", ivKeys);
  if (grab) {
    grab.addEventListener("keydown", ivKeys);
    grab.addEventListener("pointerdown", function (e) { pointerDown(e, "ivote"); });
    grab.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }
  function dismissHint() {
    var hint = document.getElementById("iv-hint");
    if (!hint) return;
    hint.hidden = true;
    try { localStorage.setItem("mb-ivote-hint", "1"); } catch (err) {}
  }
  try { if (localStorage.getItem("mb-ivote-hint")) dismissHint(); } catch (err) {}

  function wireBa(id, which) {
    var box = document.getElementById(id);
    if (!box) return;
    if (reduce) box.hidden = false;
    box.querySelectorAll("button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        btn.setAttribute("aria-pressed", "true");
        var mode = btn.getAttribute("data-ba");
        if (which === "hero") paintHero(mode === "before" ? 0 : 5, false);
        if (which === "iv") { ivKey = null; ivMode = mode; paintIvote(mode === "before" ? 0 : 1, false); }
      });
    });
  }
  wireBa("hero-ba", "hero");
  wireBa("iv-ba", "iv");
  if (reduce) {
    rsCases.forEach(function (c) { c.mode = "after"; });
    ivMode = "after";
  }

  function releaseScrubKeys() {
    rsCases.forEach(function (c) { c.key = null; });
    ivKey = null;
  }
  window.addEventListener("wheel", releaseScrubKeys, { passive: true, capture: true });
  window.addEventListener("touchmove", releaseScrubKeys, { passive: true, capture: true });

  var ticking = false;
  var ivNear = false;
  function onScroll() {
    if (ticking || reduce) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      rsCases.forEach(function (c) {
        if (c.mode !== "scroll") return;
        var actual = mobile() ? scrubProgress(c.stage) : scrubProgress(c.scrub);
        if (c.key !== null) {
          var dist = Math.abs(actual - c.key / 4);
          if (dist <= 0.02) c.near = true;
          else if (c.near && dist > 0.03) { c.key = null; c.near = false; }
        } else c.near = false;
        if (c.key !== null) paintRsCase(c, c.key / 4, c.key);
        else paintRsCase(c, actual);
      });
      if (ivMode === "scroll" && !mobile()) {
        var ivActual = scrubProgress(ivScrub);
        if (ivKey !== null) {
          var ivTarget = [0, 0.25, 1][ivKey];
          var ivDist = Math.abs(ivActual - ivTarget);
          if (ivDist <= 0.02) ivNear = true;
          else if (ivNear && ivDist > 0.03) { ivKey = null; ivNear = false; }
        } else ivNear = false;
        if (ivKey !== null) paintIvote([0, 0.25, 1][ivKey], false, ivKey);
        else paintIvote(ivActual, false);
      }
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  function markBooted() {
    document.documentElement.classList.add("is-booted");
    if (!reduce) document.documentElement.classList.add("motion-ready");
  }

  function finishBoot() {
    paintHero(heroK, false, true);
    setTimeout(function () {
      rsCases.forEach(paintRsCaseAuto);
      setTimeout(function () {
        if (reduce || ivMode !== "scroll") paintIvote(ivMode === "before" ? 0 : 1, false);
        else if (mobile()) paintIvote(ivoteP, false, ivKey === null ? undefined : ivKey);
        else if (ivKey !== null) paintIvote([0, 0.25, 1][ivKey], false, ivKey);
        else paintIvote(scrubProgress(ivScrub), false);
        setTimeout(function () {
          paintHero(heroK, false);
          markBooted();
        }, 0);
      }, 0);
    }, 0);
  }

  setTimeout(finishBoot, 0);

  /* ---------- menu ---------- */
  var menuBtn = document.getElementById("menu-btn");
  var sheet = document.getElementById("menu");
  var closer = document.getElementById("menu-close");
  var mainEl = document.getElementById("main");
  var footEl = document.querySelector("footer");
  var skipEl = document.querySelector(".skip");
  function menuItems() {
    return Array.prototype.slice.call(sheet.querySelectorAll("button, a[href]"));
  }
  function closeMenu() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    mainEl.inert = false;
    footEl.inert = false;
    if (skipEl) skipEl.inert = false;
    menuBtn.focus();
  }
  function openMenu() {
    sheet.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    mainEl.inert = true;
    footEl.inert = true;
    if (skipEl) skipEl.inert = true;
    closer.focus();
  }
  menuBtn.addEventListener("click", openMenu);
  closer.addEventListener("click", closeMenu);
  sheet.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });
  sheet.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeMenu(); return; }
    if (e.key !== "Tab") return;
    var items = menuItems();
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- directory search ---------- */
  var search = document.getElementById("project-search");
  var count = document.getElementById("project-count");
  var items = document.querySelectorAll(".repos li");
  function applySearch() {
    var q = (search.value || "").toLowerCase().trim();
    var shown = 0;
    items.forEach(function (el) {
      var hay = ((el.getAttribute("data-search") || "") + " " + el.textContent).toLowerCase();
      var ok = !q || hay.indexOf(q) !== -1;
      el.classList.toggle("is-hidden", !ok);
      if (ok) shown++;
    });
    count.textContent = q ? shown + " repositories match." : items.length + " repositories listed.";
  }
  if (search) {
    search.addEventListener("input", applySearch);
    applySearch();
  }

  /* ---------- estimator ---------- */
  var form = document.getElementById("estimator-form");
  var out = document.getElementById("estimate-output");
  if (form && out) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var picked = Array.prototype.slice.call(form.querySelectorAll('input[name="scope"]:checked')).map(function (i) { return i.value; });
      var timeline = form.querySelector('input[name="timeline"]:checked');
      var tl = timeline ? timeline.value : "flexible";
      if (!picked.length) {
        out.innerHTML = "<h3>Pick at least one thing to build</h3><p>Tick web app, mobile app, or an AI feature, and a scope will show up here.</p>";
        out.hidden = false;
        return;
      }
      var weeks = 0, stack = [], phases = [];
      if (picked.indexOf("web") !== -1) { weeks += 6; stack.push("PHP / Symfony or Laravel API", "React web app", "Docker-based builds"); phases.push("Web app: one API, one login, one design language, so a later mobile app can reuse it"); }
      if (picked.indexOf("mobile") !== -1) { weeks += 6; stack.push("React Native"); phases.push("Mobile app: the same API as the web app, so people can move between phone and web"); }
      if (picked.indexOf("ai") !== -1) { weeks += 4; stack.push("Python", "RAG over your own documents"); phases.push("AI feature: retrieval first, generation second, with sources and a person in the loop for judgement calls"); }
      var pace = tl === "fast" ? "Tight timeline: cut scope to a first working version, then iterate weekly." :
                 tl === "steady" ? "Steady pace: a full first version, demoed weekly, then a polish pass." :
                 "Flexible timeline: the most valuable part ships first.";
      var band = weeks <= 6 ? "about " + weeks + " weeks for a focused first version" : "about " + (weeks - 2) + "–" + (weeks + 2) + " weeks for a first version";
      var names = picked.map(function (p) { return p === "web" ? "web app" : p === "mobile" ? "mobile app" : "AI / RAG feature"; }).join(" + ");
      out.innerHTML = "<h3>Your scope: " + names + "</h3>" +
        "<p><b>Indicative effort:</b> " + band + ", at the contract rate of $39/hour. A firm quote follows a short scoping call.</p>" +
        "<p><b>Suggested stack:</b> " + stack.join(" · ") + ".</p><ul>" +
        phases.map(function (p) { return "<li>" + p + ".</li>"; }).join("") +
        "<li>Weekly demo, so you see working software.</li><li>Handover with documentation.</li></ul><p>" + pace + "</p>" +
        "<p><b>Next step:</b> <a href=\"mailto:zeeshanahmad.developer@gmail.com?subject=New%20project\">email Zeeshan</a> with one sentence about what you want built.</p>";
      out.hidden = false;
    });
  }

  /* ---------- RAG demo ---------- */
  var corpus = [
    { id: "services", title: "Services", text: "Contract projects only: full web applications, mobile apps in React Native, and AI features such as RAG search and LLM assistants. Not full-time employment." },
    { id: "stack", title: "Stack", text: "PHP with Symfony or Laravel on the back end, React on the web, React Native for mobile, and Python for AI work. Shipping uses Docker and CI pipelines." },
    { id: "healthcare", title: "Healthcare", text: "Chief Software Engineer at AdventEHR, on a healthcare EMR platform. In healthcare, AI has to give clinicians minutes back and stay out of judgement calls." },
    { id: "voiced", title: "Voiced", text: "Voiced stores posted video in Backblaze B2, transcodes it with FFmpeg to HLS, and keeps live video as a short rolling window. Group calls store nothing." },
    { id: "rate", title: "Rate and availability", text: "The contract rate is $39 an hour. Available for contract and project work for startups and healthcare clients. Based in Newcastle upon Tyne, working in UK time." },
    { id: "rag", title: "RAG", text: "RAG stands for retrieval-augmented generation. The system searches your own documents, finds the relevant pages, and answers using those pages, with sources. There is no retraining. If the documents do not contain the answer, it says so." }
  ];
  var stop = { a:1,an:1,the:1,is:1,are:1,do:1,does:1,you:1,your:1,i:1,me:1,my:1,what:1,how:1,can:1,could:1,to:1,of:1,in:1,on:1,for:1,with:1,and:1,or:1,it:1,its:1,this:1,that:1 };
  function tokens(s) {
    return (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return !stop[w] && w.length > 2; });
  }
  var ragForm = document.getElementById("rag-demo");
  var ragOut = document.getElementById("rag-output");
  function runRag(q) {
    var qs = tokens(q);
    var scored = corpus.map(function (c) {
      var ct = tokens(c.title + " " + c.text);
      var hits = qs.filter(function (w) { return ct.indexOf(w) !== -1; }).length;
      return { chunk: c, score: qs.length ? hits / qs.length : 0, hits: hits };
    }).sort(function (a, b) { return b.score - a.score; });
    var top = scored.slice(0, 2);
    var html = "<h3>Retrieve</h3><p>Keywords: " + (qs.join(", ") || "none recognised") + ".</p>";
    scored.slice(0, 4).forEach(function (s, i) {
      html += "<div class=\"chunk" + (i < 2 && s.hits > 0 ? " hit" : "") + "\"><span class=\"score\">" + Math.round(s.score * 100) + "% match · " + s.hits + " keyword" + (s.hits === 1 ? "" : "s") + "</span><b>" + s.chunk.title + "</b><br>" + s.chunk.text + "</div>";
    });
    html += "<h3>Answer, only from what was retrieved</h3>";
    if (!top[0] || top[0].hits === 0) {
      html += "<p>Nothing in these notes answers that, so this demo will not invent one. Try services, stack, healthcare, rate, or RAG.</p>";
    } else {
      html += "<p>" + top[0].chunk.text + (top[1].hits > 0 ? " " + top[1].chunk.text : "") + "</p><p class=\"fine\">Sources: " + top.filter(function (s) { return s.hits > 0; }).map(function (s) { return s.chunk.title; }).join(", ") + ".</p>";
    }
    ragOut.innerHTML = html;
    ragOut.hidden = false;
  }
  if (ragForm) {
    ragForm.addEventListener("submit", function (e) {
      e.preventDefault();
      runRag(document.getElementById("rag-q").value);
    });
    document.querySelectorAll("[data-example]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.getElementById("rag-q").value = b.getAttribute("data-example");
        runRag(b.getAttribute("data-example"));
      });
    });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
