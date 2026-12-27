(function (root) {
  "use strict";

  function isUnbounded(node) {
    return node && node.type === "quantifier" && node.max === Infinity;
  }

  function isBroadAtom(node) {
    if (!node) {
      return false;
    }
    if (node.type === "dot") {
      return true;
    }
    if (node.type === "escape" && (node.value === "\\w" || node.value === "\\d" || node.value === "\\s" || node.value === "\\S" || node.value === "\\D" || node.value === "\\W")) {
      return true;
    }
    if (node.type === "charClass") {
      return true;
    }
    return false;
  }

  function atomSignature(node) {
    if (!node) {
      return "";
    }
    if (node.type === "literal") {
      return "L:" + (node.value ? node.value[0] : "");
    }
    if (node.type === "dot") {
      return "DOT";
    }
    if (node.type === "charClass") {
      return "CC:" + node.display;
    }
    if (node.type === "escape") {
      return "ESC:" + node.value;
    }
    if (node.type === "group") {
      return atomSignature(node.body);
    }
    if (node.type === "sequence" && node.items.length) {
      return atomSignature(node.items[0]);
    }
    if (node.type === "quantifier") {
      return atomSignature(node.body);
    }
    return node.type;
  }

  function analyzeRedos(ast) {
    var findings = [];

    function walk(node, inUnboundedLoop) {
      if (!node) {
        return;
      }

      if (node.type === "quantifier") {
        var unbounded = isUnbounded(node);
        if (unbounded && inUnboundedLoop) {
          findings.push({
            severity: "high",
            rule: "nested_quantifier",
            message: "Quantificador ilimitado aninhado dentro de outro loop ilimitado pode causar backtracking exponencial (ex.: (a+)+)."
          });
        }

        if (unbounded && node.body && node.body.type === "group") {
          var inner = node.body.body;
          if (inner && inner.type === "alternation") {
            var seen = {};
            var hasOverlap = false;
            inner.branches.forEach(function (branch) {
              var sig = atomSignature(branch);
              if (sig === "DOT" || (sig && seen[sig])) {
                hasOverlap = true;
              }
              if (sig) {
                seen[sig] = true;
              }
            });
            if (hasOverlap) {
              findings.push({
                severity: "high",
                rule: "overlapping_alternation",
                message: "Alternância repetida com ramos sobrepostos ou curinga (ex.: (a|a)+ ou (.*|a)+) eleva o risco de ReDoS."
              });
            }
          }
        }

        walk(node.body, inUnboundedLoop || unbounded);
        return;
      }

      if (node.type === "sequence") {
        for (var i = 0; i < node.items.length - 1; i += 1) {
          var a = node.items[i];
          var b = node.items[i + 1];
          if (isUnbounded(a) && isUnbounded(b)) {
            if (isBroadAtom(a.body) && isBroadAtom(b.body)) {
              findings.push({
                severity: "medium",
                rule: "adjacent_quantifiers",
                message: "Dois quantificadores ilimitados adjacentes sobre classes amplas podem degradar desempenho em entradas sem match."
              });
            } else if (atomSignature(a.body) && atomSignature(a.body) === atomSignature(b.body)) {
              findings.push({
                severity: "medium",
                rule: "adjacent_quantifiers",
                message: "Quantificadores adjacentes idênticos podem causar backtracking polinomial."
              });
            }
          }
        }
        node.items.forEach(function (item) {
          walk(item, inUnboundedLoop);
        });
        return;
      }

      if (node.type === "alternation") {
        node.branches.forEach(function (branch) {
          walk(branch, inUnboundedLoop);
        });
        return;
      }

      if (node.type === "group") {
        walk(node.body, inUnboundedLoop);
      }
    }

    walk(ast, false);

    var risk = "low";
    if (findings.some(function (f) { return f.severity === "high"; })) {
      risk = "high";
    } else if (findings.length > 0) {
      risk = "medium";
    }
    return { risk: risk, findings: findings };
  }

  root.RegexLab = root.RegexLab || {};
  root.RegexLab.analyzeRedos = analyzeRedos;
})(typeof window !== "undefined" ? window : globalThis);
