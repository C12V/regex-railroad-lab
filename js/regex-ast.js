(function (root) {
  "use strict";

  function parseRegex(source) {
    var pos = 0;
    var groupCounter = 0;
    var len = source.length;

    function peek() {
      return pos < len ? source[pos] : "";
    }

    function next() {
      return source[pos++];
    }

    function fail(msg) {
      var err = new SyntaxError(msg + " (posição " + pos + ")");
      err.position = pos;
      throw err;
    }

    function parseAlternation() {
      var branches = [parseSequence()];
      while (peek() === "|") {
        next();
        branches.push(parseSequence());
      }
      if (branches.length === 1) {
        return branches[0];
      }
      return { type: "alternation", branches: branches };
    }

    function parseSequence() {
      var items = [];
      while (pos < len) {
        var ch = peek();
        if (ch === ")" || ch === "|") {
          break;
        }
        items.push(parseQuantified());
      }
      if (items.length === 1) {
        return items[0];
      }
      return { type: "sequence", items: items };
    }

    function parseQuantified() {
      var atom = parseAtom();
      var ch = peek();
      if (ch === "*" || ch === "+" || ch === "?") {
        next();
        var lazy = false;
        if (peek() === "?") {
          next();
          lazy = true;
        }
        var min = ch === "+" ? 1 : 0;
        var max = ch === "?" ? 1 : Infinity;
        return {
          type: "quantifier",
          min: min,
          max: max,
          lazy: lazy,
          body: atom
        };
      }
      if (ch === "{") {
        var q = tryParseBraces();
        if (q) {
          var isLazy = false;
          if (peek() === "?") {
            next();
            isLazy = true;
          }
          return {
            type: "quantifier",
            min: q.min,
            max: q.max,
            lazy: isLazy,
            body: atom
          };
        }
      }
      return atom;
    }

    function tryParseBraces() {
      var saved = pos;
      next();
      var minStr = "";
      while (pos < len && source[pos] >= "0" && source[pos] <= "9") {
        minStr += next();
      }
      if (!minStr) {
        pos = saved;
        return null;
      }
      var minVal = parseInt(minStr, 10);
      var maxVal = minVal;
      if (peek() === ",") {
        next();
        var maxStr = "";
        while (pos < len && source[pos] >= "0" && source[pos] <= "9") {
          maxStr += next();
        }
        maxVal = maxStr ? parseInt(maxStr, 10) : Infinity;
      }
      if (peek() !== "}") {
        pos = saved;
        return null;
      }
      next();
      if (maxVal < minVal) {
        fail("Intervalo de quantificador inválido");
      }
      return { min: minVal, max: maxVal };
    }

    function parseAtom() {
      var ch = peek();
      if (!ch) {
        return { type: "literal", value: "" };
      }
      if (ch === "^") {
        next();
        return { type: "anchor", value: "^", label: "início" };
      }
      if (ch === "$") {
        next();
        return { type: "anchor", value: "$", label: "fim" };
      }
      if (ch === ".") {
        next();
        return { type: "dot", label: "qualquer char" };
      }
      if (ch === "(") {
        return parseGroup();
      }
      if (ch === "[") {
        return parseCharClass();
      }
      if (ch === "\\") {
        return parseEscape();
      }
      if (ch === "*" || ch === "+" || ch === "?") {
        fail("Quantificador inesperado '" + ch + "'");
      }
      return parseLiteral();
    }

    function parseGroup() {
      next();
      var kind = "capture";
      var name = null;
      var index = null;

      if (peek() === "?") {
        next();
        var marker = next();
        if (marker === ":") {
          kind = "non-capture";
        } else if (marker === "=") {
          kind = "lookahead";
        } else if (marker === "!") {
          kind = "neg-lookahead";
        } else if (marker === "<") {
          var nextCh = peek();
          if (nextCh === "=") {
            next();
            kind = "lookbehind";
          } else if (nextCh === "!") {
            next();
            kind = "neg-lookbehind";
          } else {
            var nameBuf = "";
            while (pos < len && peek() !== ">") {
              nameBuf += next();
            }
            if (peek() !== ">" || !nameBuf) {
              fail("Nome de grupo inválido");
            }
            next();
            kind = "named";
            name = nameBuf;
            groupCounter += 1;
            index = groupCounter;
          }
        } else {
          fail("Modificador de grupo desconhecido");
        }
      } else {
        groupCounter += 1;
        index = groupCounter;
      }

      var body = parseAlternation();
      if (peek() !== ")") {
        fail("Parêntese ')' ausente");
      }
      next();

      return {
        type: "group",
        kind: kind,
        index: index,
        name: name,
        body: body
      };
    }

    function parseCharClass() {
      var start = pos;
      next();
      var negated = false;
      if (peek() === "^") {
        negated = true;
        next();
      }
      var raw = "";
      var first = true;
      while (pos < len) {
        var ch = next();
        if (ch === "\\" && pos < len) {
          raw += ch + next();
          first = false;
          continue;
        }
        if (ch === "]" && !first) {
          return {
            type: "charClass",
            negated: negated,
            raw: raw,
            display: source.slice(start, pos)
          };
        }
        raw += ch;
        first = false;
      }
      fail("Classe de caracteres '[' não fechada");
    }

    function parseEscape() {
      next();
      if (pos >= len) {
        fail("Escape '\\' incompleto");
      }
      var ch = next();
      if (ch === "b" || ch === "B") {
        return {
          type: "anchor",
          value: "\\" + ch,
          label: ch === "b" ? "limite palavra" : "não-limite"
        };
      }
      var labels = {
        d: "dígito (0-9)",
        D: "não-dígito",
        w: "palavra (A-z0-9_)",
        W: "não-palavra",
        s: "espaço",
        S: "não-espaço",
        n: "\\n",
        r: "\\r",
        t: "\\t"
      };
      if (labels[ch]) {
        return { type: "escape", value: "\\" + ch, label: labels[ch] };
      }
      if (ch >= "1" && ch <= "9") {
        return { type: "escape", value: "\\" + ch, label: "ref #" + ch };
      }
      return { type: "literal", value: ch };
    }

    function parseLiteral() {
      var value = next();
      while (pos < len) {
        var ch = peek();
        if ("^$.|()[]\\*+?{".indexOf(ch) !== -1) {
          break;
        }
        var nextCh = pos + 1 < len ? source[pos + 1] : "";
        if (nextCh === "*" || nextCh === "+" || nextCh === "?" || nextCh === "{") {
          break;
        }
        value += next();
      }
      return { type: "literal", value: value };
    }

    var ast = parseAlternation();
    if (pos < len) {
      fail("Caractere inesperado '" + peek() + "'");
    }
    return ast;
  }

  root.RegexLab = root.RegexLab || {};
  root.RegexLab.parseRegex = parseRegex;
})(typeof window !== "undefined" ? window : globalThis);
