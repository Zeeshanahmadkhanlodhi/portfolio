/* Portfolio interactions: case-study filter, project estimator, RAG explainer demo.
   All client-side. No data leaves the page. */
(function () {
  "use strict";

  /* ---------- Project directory search ---------- */
  var search = document.getElementById("project-search");
  var count = document.getElementById("project-count");
  var projs = document.querySelectorAll(".proj");
  function applySearch() {
    var q = (search.value || "").toLowerCase().trim();
    var shown = 0;
    projs.forEach(function (el) {
      var hay = ((el.getAttribute("data-search") || "") + " " + el.textContent).toLowerCase();
      var ok = !q || hay.indexOf(q) !== -1;
      el.style.display = ok ? "" : "none";
      if (ok) shown++;
    });
    if (count) count.textContent = q ? shown + " project(s) matching “" + search.value + "”." : projs.length + " projects listed below.";
  }
  if (search) { search.addEventListener("input", applySearch); applySearch(); }

  /* ---------- Case-study filter ---------- */
  var chips = document.querySelectorAll(".chip");
  var cases = document.querySelectorAll(".case");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      var f = chip.getAttribute("data-filter");
      cases.forEach(function (el) {
        var tags = (el.getAttribute("data-tags") || "").split(" ");
        el.hidden = !(f === "all" || tags.indexOf(f) !== -1);
      });
    });
  });

  /* ---------- Project estimator ---------- */
  var form = document.getElementById("estimator-form");
  var out = document.getElementById("estimate-output");
  if (form && out) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var picked = Array.prototype.slice.call(form.querySelectorAll('input[name="scope"]:checked')).map(function (i) { return i.value; });
      var timeline = form.querySelector('input[name="timeline"]:checked');
      var tl = timeline ? timeline.value : "flexible";
      if (picked.length === 0) {
        out.innerHTML = "<h4>Pick at least one thing to build</h4><p>Tick web app, mobile app, or an AI feature above, and I will scope it here.</p>";
        out.hidden = false;
        return;
      }
      var weeks = 0, stack = [], phases = [];
      if (picked.indexOf("web") !== -1) { weeks += 6; stack.push("PHP / Symfony or Laravel API", "React web app", "Docker-based builds"); phases.push("Web app: one API, one login, one design language — so mobile can reuse it later"); }
      if (picked.indexOf("mobile") !== -1) { weeks += 6; stack.push("React Native (one codebase for iOS and Android)"); phases.push("Mobile app: same API as the web app, so users move between phone and web without friction"); }
      if (picked.indexOf("ai") !== -1) { weeks += 4; stack.push("Python", "RAG over your own documents", "LLM with human-in-the-loop checks"); phases.push("AI feature: retrieval first, generation second — answers cite your documents, and a person stays in the loop for judgement calls"); }
      var pace = tl === "fast" ? "Tight timeline — we cut scope to a first working version, then iterate weekly." :
                 tl === "steady" ? "Steady pace — a full first version, demoed weekly, then a polish pass." :
                 "Flexible timeline — we sequence the work so the most valuable part ships first.";
      var band = weeks <= 6 ? "about " + weeks + " weeks for a focused first version" :
                 "about " + (weeks - 2) + "–" + (weeks + 2) + " weeks for a first version";
      var names = picked.map(function (p) { return p === "web" ? "web app" : p === "mobile" ? "mobile app" : "AI / RAG feature"; }).join(" + ");
      out.innerHTML =
        "<h4>Your scope: " + names + "</h4>" +
        "<p><b>Indicative effort:</b> " + band + ", at my contract rate of $39/hour — a firm quote follows a short scoping call, once we agree what is in and what is out.</p>" +
        "<p><b>Suggested stack:</b> " + stack.join(" · ") + ".</p>" +
        "<p><b>How it would run:</b></p><ul>" +
        phases.map(function (p) { return "<li>" + p + ".</li>"; }).join("") +
        "<li>Weekly demo, so you see working software, not a status report.</li>" +
        "<li>Handover with documentation, so your team can run it after I leave.</li></ul>" +
        "<p>" + pace + "</p>" +
        "<p><b>Next step:</b> message me on <a href=\"https://www.linkedin.com/in/zeeshanahmad001\">LinkedIn</a> with one sentence about what you want built. I reply the same day.</p>";
      out.hidden = false;
      if (out.scrollIntoView) out.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  /* ---------- RAG explainer demo ----------
     A small, honest corpus: Zeeshan's own service notes. The demo scores
     chunks by word overlap with the question, retrieves the best two,
     and assembles an answer only from those chunks. */
  var corpus = [
    { id: "services", title: "Services — what I build", text: "I take on contract projects: full web applications, mobile apps in React Native, and AI features such as RAG search and LLM assistants. I do not take full-time employment." },
    { id: "stack", title: "Stack", text: "My stack is PHP with Symfony or Laravel on the back end, React on the web, React Native for mobile, and Python for AI and machine learning work. I ship with Docker and CI pipelines." },
    { id: "healthcare", title: "Healthcare", text: "At Advent EHR I was Chief Software Engineer on a healthcare EMR platform. In healthcare, AI must give clinicians minutes back and stay out of judgement calls." },
    { id: "voiced", title: "Voiced — video platform", text: "Voiced stores posted video in the cloud in Backblaze B2, transcodes it with FFmpeg to HLS, and keeps live video as a short rolling window. Group calls store nothing." },
    { id: "rate", title: "Rate and availability", text: "My contract rate is $39 an hour. I am available for contract and project work for startups and healthcare clients in the US, Europe, UAE and Saudi Arabia. I am based in Newcastle upon Tyne, working in UK time." },
    { id: "rag", title: "RAG — how it works", text: "RAG stands for Retrieval-Augmented Generation. Before answering, the system searches your own documents, finds the relevant pages, and answers using those pages, with sources. There is no retraining." }
  ];
  var stop = new Set(["a","an","the","is","are","do","does","you","your","i","me","my","what","how","can","could","should","to","of","in","on","for","with","and","or","it","its","this","that","there","here","please","tell"]);
  function tokens(s) {
    return (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return !stop.has(w) && w.length > 2; });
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
    var html = "<h4>Step 1 — Retrieve</h4><p>Your question was split into keywords (" + (qs.join(", ") || "none recognised") + "). Each document chunk was scored by how many keywords it contains.</p>";
    scored.slice(0, 4).forEach(function (s, i) {
      html += "<div class=\"chunk" + (i < 2 && s.hits > 0 ? " hit" : "") + "\"><span class=\"score\">" + Math.round(s.score * 100) + "% match · " + s.hits + " keyword" + (s.hits === 1 ? "" : "s") + "</span><b>" + s.chunk.title + "</b><br>" + s.chunk.text + "</div>";
    });
    html += "<h4>Step 2 — Generate, only from what was retrieved</h4>";
    if (top[0].hits === 0) {
      html += "<p class=\"answer\">I cannot answer that from the documents I have — and that is the point. A good RAG system says so, instead of inventing an answer. Try a question about my services, stack, healthcare work, rate, or RAG itself.</p>";
    } else {
      html += "<p class=\"answer\">Based on the retrieved chunks: " + top[0].chunk.text + (top[1].hits > 0 ? " " + top[1].chunk.text : "") + "</p>" +
        "<p class=\"small muted\">Sources: " + top.filter(function (s) { return s.hits > 0; }).map(function (s) { return s.chunk.title; }).join(", ") + ". In a real client build, those sources would be your documents — policies, manuals, patient guidance — and every answer would cite the page it came from.</p>";
    }
    ragOut.innerHTML = html;
    ragOut.hidden = false;
  }
  if (ragForm && ragOut) {
    ragForm.addEventListener("submit", function (e) { e.preventDefault(); runRag(document.getElementById("rag-q").value); });
    document.querySelectorAll("[data-example]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.getElementById("rag-q").value = b.getAttribute("data-example");
        runRag(b.getAttribute("data-example"));
      });
    });
  }

  /* ---------- Footer year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
