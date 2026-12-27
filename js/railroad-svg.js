(function (root) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var FONT = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

  function el(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function measureText(text) {
    var safe = String(text || "");
    return Math.max(24, Math.min(280, safe.length * 7.8 + 20));
  }

  function shorten(text, maxLen) {
    var s = String(text || "");
    return s.length > maxLen ? s.slice(0, maxLen - 3) + "..." : s;
  }

  function makeBox(label, fill, stroke, textColor) {
    var shown = shorten(label, 34);
    var w = measureText(shown);
    var h = 28;
    var g = el("g");
    g.appendChild(el("rect", {
      x: 0,
      y: 0,
      width: w,
      height: h,
      rx: 6,
      fill: fill,
      stroke: stroke,
      "stroke-width": 1.5
    }));
    g.appendChild(el("text", {
      x: w / 2,
      y: 18,
      "text-anchor": "middle",
      "font-family": FONT,
      "font-size": 12,
      fill: textColor
    }, shown));
    return { node: g, w: w, h: h, anchorY: h / 2 };
  }

  function renderNode(ast) {
    if (!ast) {
      return makeBox("vazio", "#f8fafc", "#94a3b8", "#64748b");
    }

    if (ast.type === "literal") {
      var lbl = ast.value === "" ? "vazio" : '"' + ast.value + '"';
      return makeBox(lbl, "#ffffff", "#334155", "#0f172a");
    }
    if (ast.type === "charClass") {
      return makeBox(ast.display, "#ccfbf1", "#0f766e", "#115e59");
    }
    if (ast.type === "escape") {
      return makeBox(ast.label, "#e0f2fe", "#0369a1", "#0c4a6e");
    }
    if (ast.type === "dot") {
      return makeBox("qualquer char", "#ede9fe", "#6d28d9", "#4c1d95");
    }
    if (ast.type === "anchor") {
      return makeBox(ast.label, "#fef3c7", "#b45309", "#78350f");
    }

    if (ast.type === "sequence") {
      if (!ast.items.length) {
        return makeBox("vazio", "#f8fafc", "#94a3b8", "#64748b");
      }
      var rendered = ast.items.map(renderNode);
      var gap = 16;
      var maxAbove = 0;
      var maxBelow = 0;
      var totalW = 0;

      rendered.forEach(function (r, idx) {
        maxAbove = Math.max(maxAbove, r.anchorY);
        maxBelow = Math.max(maxBelow, r.h - r.anchorY);
        totalW += r.w + (idx > 0 ? gap : 0);
      });

      var g = el("g");
      var x = 0;
      var anchorY = maxAbove;
      rendered.forEach(function (r, idx) {
        if (idx > 0) {
          g.appendChild(el("line", {
            x1: x - gap,
            y1: anchorY,
            x2: x,
            y2: anchorY,
            stroke: "#475569",
            "stroke-width": 1.6
          }));
        }
        r.node.setAttribute("transform", "translate(" + x + "," + (anchorY - r.anchorY) + ")");
        g.appendChild(r.node);
        x += r.w + gap;
      });
      return { node: g, w: totalW, h: maxAbove + maxBelow, anchorY: anchorY };
    }

    if (ast.type === "alternation") {
      var branches = ast.branches.map(renderNode);
      var maxW = 0;
      var vGap = 14;
      var railPad = 24;
      var yCursor = 0;
      var positions = [];

      branches.forEach(function (b) {
        maxW = Math.max(maxW, b.w);
        positions.push({ b: b, y: yCursor, cy: yCursor + b.anchorY });
        yCursor += b.h + vGap;
      });

      var totalH = Math.max(0, yCursor - vGap);
      var width = maxW + railPad * 2;
      var anchorY = positions[0].cy;
      var g = el("g");

      positions.forEach(function (item) {
        var bx = (width - item.b.w) / 2;
        item.b.node.setAttribute("transform", "translate(" + bx + "," + item.y + ")");
        g.appendChild(item.b.node);

        if (item.cy === anchorY) {
          g.appendChild(el("path", {
            d: "M 0 " + anchorY + " H " + bx + " M " + (bx + item.b.w) + " " + anchorY + " H " + width,
            fill: "none",
            stroke: "#475569",
            "stroke-width": 1.6
          }));
        } else {
          g.appendChild(el("path", {
            d:
              "M 0 " + anchorY +
              " C " + (railPad * 0.55) + " " + anchorY + ", " + (railPad * 0.45) + " " + item.cy + ", " + railPad + " " + item.cy +
              " H " + bx +
              " M " + (bx + item.b.w) + " " + item.cy +
              " H " + (width - railPad) +
              " C " + (width - railPad * 0.45) + " " + item.cy + ", " + (width - railPad * 0.55) + " " + anchorY + ", " + width + " " + anchorY,
            fill: "none",
            stroke: "#475569",
            "stroke-width": 1.6
          }));
        }
      });

      return { node: g, w: width, h: totalH, anchorY: anchorY };
    }

    if (ast.type === "group") {
      var inner = renderNode(ast.body);
      var padX = 12;
      var topLabelH = 18;
      var padBottom = 10;
      var gw = inner.w + padX * 2;
      var gh = inner.h + topLabelH + padBottom;
      var label = "";

      if (ast.kind === "capture") {
        label = "grupo #" + ast.index;
      } else if (ast.kind === "named") {
        label = "grupo #" + ast.index + " <" + ast.name + ">";
      } else if (ast.kind === "non-capture") {
        label = "não-captura";
      } else if (ast.kind === "lookahead") {
        label = "lookahead (?=)";
      } else if (ast.kind === "neg-lookahead") {
        label = "lookahead neg (?!)";
      } else if (ast.kind === "lookbehind") {
        label = "lookbehind (?<=)";
      } else if (ast.kind === "neg-lookbehind") {
        label = "lookbehind neg (?<!)";
      }

      var g = el("g");
      g.appendChild(el("rect", {
        x: 0,
        y: 6,
        width: gw,
        height: gh - 6,
        rx: 8,
        fill: ast.kind === "capture" || ast.kind === "named" ? "rgba(15,118,110,0.04)" : "rgba(100,116,139,0.05)",
        stroke: ast.kind === "capture" || ast.kind === "named" ? "#0f766e" : "#94a3b8",
        "stroke-dasharray": "4 3",
        "stroke-width": 1.2
      }));
      g.appendChild(el("text", {
        x: 10,
        y: 16,
        "font-family": FONT,
        "font-size": 10,
        "font-weight": 700,
        fill: ast.kind === "capture" || ast.kind === "named" ? "#0f766e" : "#475569"
      }, label));

      inner.node.setAttribute("transform", "translate(" + padX + "," + (topLabelH + 4) + ")");
      g.appendChild(inner.node);

      var ay = topLabelH + 4 + inner.anchorY;
      g.appendChild(el("path", {
        d: "M 0 " + ay + " H " + padX + " M " + (padX + inner.w) + " " + ay + " H " + gw,
        fill: "none",
        stroke: "#475569",
        "stroke-width": 1.6
      }));

      return { node: g, w: gw, h: gh + 4, anchorY: ay };
    }

    if (ast.type === "quantifier") {
      var body = renderNode(ast.body);
      var qPad = 18;
      var hasSkip = ast.min === 0;
      var hasLoop = ast.max > 1;
      var topSpace = hasSkip ? 18 : 0;
      var bottomSpace = hasLoop ? 22 : 0;
      var qw = body.w + qPad * 2;
      var qh = topSpace + body.h + bottomSpace;
      var qay = topSpace + body.anchorY;
      var qg = el("g");

      body.node.setAttribute("transform", "translate(" + qPad + "," + topSpace + ")");
      qg.appendChild(body.node);

      qg.appendChild(el("path", {
        d: "M 0 " + qay + " H " + qPad + " M " + (qPad + body.w) + " " + qay + " H " + qw,
        fill: "none",
        stroke: "#475569",
        "stroke-width": 1.6
      }));

      if (hasSkip) {
        qg.appendChild(el("path", {
          d:
            "M 2 " + qay +
            " Q 2 4, 16 4 H " + (qw - 16) +
            " Q " + (qw - 2) + " 4, " + (qw - 2) + " " + qay,
          fill: "none",
          stroke: "#64748b",
          "stroke-width": 1.4
        }));
      }

      if (hasLoop) {
        var loopY = topSpace + body.h + 10;
        qg.appendChild(el("path", {
          d:
            "M " + (qw - 4) + " " + qay +
            " Q " + (qw - 4) + " " + loopY + ", " + (qw - 16) + " " + loopY +
            " H 16 Q 4 " + loopY + ", 4 " + qay,
          fill: "none",
          stroke: ast.lazy ? "#b45309" : "#0f766e",
          "stroke-width": 1.4
        }));
        var maxLabel = ast.max === Infinity ? "∞" : String(ast.max);
        var qText = ast.min + ".." + maxLabel + (ast.lazy ? " (lazy)" : "");
        qg.appendChild(el("text", {
          x: qw / 2,
          y: loopY + 12,
          "text-anchor": "middle",
          "font-family": FONT,
          "font-size": 10,
          fill: ast.lazy ? "#b45309" : "#0f766e"
        }, qText));
      }

      return { node: qg, w: qw, h: qh, anchorY: qay };
    }

    return makeBox("?", "#f8fafc", "#94a3b8", "#64748b");
  }

  function renderRailroadSvg(ast) {
    var inner = renderNode(ast);
    var margin = 24;
    var termSpace = 22;
    var width = inner.w + margin * 2 + termSpace * 2;
    var height = Math.max(88, inner.h + margin * 2);
    var ay = margin + inner.anchorY;

    var svg = el("svg", {
      xmlns: SVG_NS,
      viewBox: "0 0 " + width + " " + height,
      width: width,
      height: height,
      role: "img"
    });

    svg.appendChild(el("rect", {
      width: width,
      height: height,
      fill: "#f8fafc"
    }));

    svg.appendChild(el("path", {
      d:
        "M " + margin + " " + ay + " H " + (margin + termSpace) +
        " M " + (margin + termSpace + inner.w) + " " + ay + " H " + (width - margin),
      fill: "none",
      stroke: "#475569",
      "stroke-width": 1.8
    }));

    svg.appendChild(el("circle", {
      cx: margin,
      cy: ay,
      r: 5,
      fill: "#0f766e"
    }));

    svg.appendChild(el("circle", {
      cx: width - margin,
      cy: ay,
      r: 5,
      fill: "#0f172a"
    }));

    inner.node.setAttribute("transform", "translate(" + (margin + termSpace) + "," + margin + ")");
    svg.appendChild(inner.node);
    return svg;
  }

  root.RegexLab = root.RegexLab || {};
  root.RegexLab.renderRailroadSvg = renderRailroadSvg;
})(typeof window !== "undefined" ? window : globalThis);
