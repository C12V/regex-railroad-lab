(function () {
  "use strict";

  var lab = window.RegexLab;
  var presetSelect = document.getElementById("preset-select");
  var patternInput = document.getElementById("pattern-input");
  var flagsInput = document.getElementById("flags-input");
  var parseError = document.getElementById("parse-error");
  var presetDesc = document.getElementById("preset-desc");
  var railroadStage = document.getElementById("railroad-stage");
  var redosBadge = document.getElementById("redos-badge");
  var redosList = document.getElementById("redos-list");
  var sampleInput = document.getElementById("sample-input");
  var highlightOutput = document.getElementById("highlight-output");
  var matchSummary = document.getElementById("match-summary");
  var groupsOutput = document.getElementById("groups-output");
  var suiteForm = document.getElementById("suite-form");
  var suiteCaseInput = document.getElementById("suite-case-input");
  var suiteExpect = document.getElementById("suite-expect");
  var suiteList = document.getElementById("suite-list");
  var suiteSummary = document.getElementById("suite-summary");
  var zoomOutBtn = document.getElementById("zoom-out");
  var zoomInBtn = document.getElementById("zoom-in");
  var zoomResetBtn = document.getElementById("zoom-reset");
  var zoomLabel = document.getElementById("zoom-label");
  var exportSvgBtn = document.getElementById("export-svg");

  var zoom = 1;
  var lastSvg = null;
  var suiteCases = [];

  function sanitizeFlags(raw) {
    var allowed = "dgimsuvy";
    var out = "";
    for (var i = 0; i < raw.length; i += 1) {
      var ch = raw[i];
      if (allowed.indexOf(ch) !== -1 && out.indexOf(ch) === -1) {
        out += ch;
      }
    }
    return out;
  }

  function applyZoom() {
    railroadStage.style.transform = "scale(" + zoom.toFixed(2) + ")";
    zoomLabel.textContent = Math.round(zoom * 100) + "%";
  }

  function loadPreset(index) {
    var p = lab.PRESETS[index];
    if (!p) {
      return;
    }
    patternInput.value = p.pattern;
    flagsInput.value = p.flags;
    sampleInput.value = p.sample;
    presetDesc.textContent = p.description;
    suiteCases = [];
    p.mustMatch.forEach(function (t) {
      suiteCases.push({ text: t, expect: "match" });
    });
    p.mustNotMatch.forEach(function (t) {
      suiteCases.push({ text: t, expect: "no-match" });
    });
    update();
  }

  function renderRedos(report) {
    redosList.replaceChildren();
    var labelMap = { low: "baixo", medium: "médio", high: "alto" };
    redosBadge.className = "badge badge-" + report.risk;
    redosBadge.textContent = "ReDoS: " + labelMap[report.risk];

    if (!report.findings.length) {
      var ok = document.createElement("li");
      ok.className = "finding-item finding-ok";
      ok.textContent = "Nenhum padrão de backtracking exponencial detectado pela análise estática.";
      redosList.appendChild(ok);
      return;
    }

    report.findings.forEach(function (f) {
      var li = document.createElement("li");
      li.className = "finding-item finding-" + (f.severity === "high" ? "high" : "medium");
      li.textContent = "[" + f.rule + "] " + f.message;
      redosList.appendChild(li);
    });
  }

  function collectMatches(pattern, flags, text) {
    var safeFlags = sanitizeFlags(flags);
    if (safeFlags.indexOf("g") === -1) {
      safeFlags += "g";
    }
    var regex = new RegExp(pattern, safeFlags);
    var matches = [];
    var m;
    var guard = 0;

    while ((m = regex.exec(text)) !== null && guard < 200) {
      guard += 1;
      matches.push({
        start: m.index,
        end: m.index + m[0].length,
        full: m[0],
        groups: m.slice(1)
      });
      if (m[0].length === 0) {
        regex.lastIndex += 1;
      }
    }
    return matches;
  }

  function renderHighlightsAndGroups(text, matches) {
    highlightOutput.replaceChildren();
    groupsOutput.replaceChildren();
    matchSummary.textContent = matches.length + (matches.length === 1 ? " match" : " matches");

    var cursor = 0;
    matches.forEach(function (m) {
      if (m.start > cursor) {
        highlightOutput.appendChild(document.createTextNode(text.slice(cursor, m.start)));
      }
      var mark = document.createElement("mark");
      mark.className = "match-hl";
      mark.textContent = m.full || "∅";
      highlightOutput.appendChild(mark);
      cursor = m.end;
    });
    if (cursor < text.length) {
      highlightOutput.appendChild(document.createTextNode(text.slice(cursor)));
    }

    if (!matches.length) {
      var empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Nenhuma ocorrência encontrada no texto de teste.";
      groupsOutput.appendChild(empty);
      return;
    }

    matches.forEach(function (m, idx) {
      var card = document.createElement("div");
      card.className = "match-card";

      var header = document.createElement("div");
      header.className = "match-card-header";
      header.textContent = "Match #" + (idx + 1) + " [" + m.start + ".." + m.end + "]: " + m.full;
      card.appendChild(header);

      if (!m.groups.length) {
        var none = document.createElement("span");
        none.className = "muted";
        none.textContent = "Sem grupos de captura";
        card.appendChild(none);
      } else {
        m.groups.forEach(function (val, gi) {
          var chip = document.createElement("span");
          chip.className = "group-chip grp-" + (gi % 5);
          chip.textContent = "$" + (gi + 1) + ": " + (val === undefined ? "undefined" : val);
          card.appendChild(chip);
        });
      }
      groupsOutput.appendChild(card);
    });
  }

  function renderSuite(pattern, flags, risk) {
    suiteList.replaceChildren();
    if (risk === "high") {
      suiteSummary.textContent = "Execução pausada (risco ReDoS alto)";
      suiteCases.forEach(function (tc, idx) {
        var li = document.createElement("li");
        li.className = "suite-item";
        var meta = document.createElement("div");
        meta.className = "suite-meta";
        meta.textContent = tc.text;
        li.appendChild(meta);
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn";
        rm.textContent = "Remover";
        rm.addEventListener("click", function () {
          suiteCases.splice(idx, 1);
          update();
        });
        li.appendChild(rm);
        suiteList.appendChild(li);
      });
      return;
    }

    var safeFlags = sanitizeFlags(flags).replace(/[gy]/g, "");
    var regex = new RegExp(pattern, safeFlags);
    var passed = 0;

    suiteCases.forEach(function (tc, idx) {
      var matched = regex.test(tc.text);
      var ok = tc.expect === "match" ? matched : !matched;
      if (ok) {
        passed += 1;
      }

      var li = document.createElement("li");
      li.className = "suite-item " + (ok ? "suite-pass" : "suite-fail");

      var meta = document.createElement("div");
      meta.className = "suite-meta";

      var status = document.createElement("span");
      status.className = "suite-status";
      status.textContent = ok ? "OK" : "FALHA";

      var expectLabel = document.createElement("span");
      expectLabel.className = "muted";
      expectLabel.textContent = tc.expect === "match" ? "deve casar:" : "não deve casar:";

      var value = document.createElement("span");
      value.textContent = tc.text;

      meta.appendChild(status);
      meta.appendChild(expectLabel);
      meta.appendChild(value);
      li.appendChild(meta);

      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "btn";
      rm.textContent = "Remover";
      rm.addEventListener("click", function () {
        suiteCases.splice(idx, 1);
        update();
      });
      li.appendChild(rm);
      suiteList.appendChild(li);
    });

    suiteSummary.textContent = passed + "/" + suiteCases.length + " passando";
  }

  function update() {
    var pattern = patternInput.value;
    var flags = sanitizeFlags(flagsInput.value);
    if (flags !== flagsInput.value) {
      flagsInput.value = flags;
    }

    parseError.hidden = true;
    parseError.textContent = "";

    var ast;
    try {
      ast = lab.parseRegex(pattern);
      new RegExp(pattern, flags);
    } catch (err) {
      parseError.hidden = false;
      parseError.textContent = err.message;
      railroadStage.replaceChildren();
      lastSvg = null;
      return;
    }

    var svg = lab.renderRailroadSvg(ast);
    lastSvg = svg;
    railroadStage.replaceChildren(svg);
    applyZoom();

    var report = lab.analyzeRedos(ast);
    renderRedos(report);

    if (report.risk === "high") {
      matchSummary.textContent = "Pausado por risco de ReDoS";
      highlightOutput.textContent = sampleInput.value;
      groupsOutput.replaceChildren();
    } else {
      var matches = collectMatches(pattern, flags, sampleInput.value);
      renderHighlightsAndGroups(sampleInput.value, matches);
    }

    renderSuite(pattern, flags, report.risk);
  }

  function exportSvg() {
    if (!lastSvg) {
      return;
    }
    var serializer = new XMLSerializer();
    var xml = serializer.serializeToString(lastSvg);
    var blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "regex-railroad.svg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  lab.PRESETS.forEach(function (p, idx) {
    var opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = p.name;
    presetSelect.appendChild(opt);
  });

  presetSelect.addEventListener("change", function () {
    loadPreset(Number(presetSelect.value));
  });
  patternInput.addEventListener("input", update);
  flagsInput.addEventListener("input", update);
  sampleInput.addEventListener("input", update);
  zoomInBtn.addEventListener("click", function () {
    zoom = Math.min(2.5, zoom + 0.15);
    applyZoom();
  });
  zoomOutBtn.addEventListener("click", function () {
    zoom = Math.max(0.4, zoom - 0.15);
    applyZoom();
  });
  zoomResetBtn.addEventListener("click", function () {
    zoom = 1;
    applyZoom();
  });
  exportSvgBtn.addEventListener("click", exportSvg);
  suiteForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var text = suiteCaseInput.value;
    if (!text) {
      return;
    }
    suiteCases.push({ text: text, expect: suiteExpect.value });
    suiteCaseInput.value = "";
    update();
  });

  loadPreset(0);
})();
