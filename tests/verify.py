from __future__ import annotations

import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "index.html",
    "vercel.json",
    "css/styles.css",
    "js/regex-ast.js",
    "js/railroad-svg.js",
    "js/redos-check.js",
    "js/presets.js",
    "js/app.js",
    "README.md",
    "LICENSE",
    ".gitignore",
]

FORBIDDEN_PATTERNS = [
    r"\beval\s*\(",
    r"\bnew\s+Function\s*\(",
    r"document\.write\s*\(",
    r"javascript:",
    r"\.innerHTML\b",
    r"\.outerHTML\b",
    r"\.insertAdjacentHTML\b",
    r"http://",
]

REQUIRED_HEADERS = [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
]


def check_balanced_braces(text: str) -> bool:
    stack: list[str] = []
    pairs = {"}": "{", ")": "(", "]": "["}
    in_str: str | None = None
    escaped = False
    for ch in text:
        if escaped:
            escaped = False
            continue
        if in_str:
            if ch == "\\":
                escaped = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ("'", '"'):
            in_str = ch
        elif ch in ("{", "(", "["):
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack


def run_checks() -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []

    missing = [f for f in REQUIRED_FILES if not (ROOT / f).is_file()]
    results.append(("required_files", not missing, f"missing={missing}"))

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "css/styles.css").read_text(encoding="utf-8")
    js_files = {f: (ROOT / f).read_text(encoding="utf-8") for f in REQUIRED_FILES if f.endswith(".js")}
    vercel_raw = (ROOT / "vercel.json").read_text(encoding="utf-8")

    vercel_data = json.loads(vercel_raw)
    headers_list = vercel_data.get("headers", [{}])[0].get("headers", [])
    header_keys = {h.get("key") for h in headers_list}
    missing_headers = [h for h in REQUIRED_HEADERS if h not in header_keys]
    results.append(("vercel_json_headers", not missing_headers, f"missing={missing_headers}"))

    csp = next((h.get("value", "") for h in headers_list if h.get("key") == "Content-Security-Policy"), "")
    results.append(("vercel_csp_strict", "script-src 'self'" in csp and "object-src 'none'" in csp, csp))

    inline_scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", html, flags=re.I)
    results.append(("no_inline_script", not inline_scripts, f"found={inline_scripts}"))

    inline_handlers = re.findall(r"\bon[a-z]+\s*=", html, flags=re.I)
    results.append(("no_inline_handlers", not inline_handlers, f"found={inline_handlers}"))

    local_refs = re.findall(r'(?:src|href)="([^"]+)"', html)
    broken_refs = [ref for ref in local_refs if not (ROOT / ref).is_file()]
    results.append(("local_refs_exist", not broken_refs and len(local_refs) >= 6, f"broken={broken_refs}"))

    all_code = html + "\n" + css + "\n" + "\n".join(js_files.values())
    sanitized_code = all_code.replace("http://www.w3.org/2000/svg", "")
    hits = [pat for pat in FORBIDDEN_PATTERNS if re.search(pat, sanitized_code, flags=re.I)]
    results.append(("no_unsafe_patterns", not hits, f"hits={hits}"))

    balanced = all(check_balanced_braces(code) for code in js_files.values())
    results.append(("js_balanced_delimiters", balanced, "checked all js files"))

    presets_text = js_files["js/presets.js"]
    preset_count = len(re.findall(r'name:\s*"', presets_text))
    results.append(("ten_presets", preset_count == 10, f"count={preset_count}"))

    ast_text = js_files["js/regex-ast.js"]
    has_ast_nodes = all(
        token in ast_text for token in ('"alternation"', '"quantifier"', '"charClass"', '"anchor"', '"group"')
    )
    results.append(("ast_node_types", has_ast_nodes, "alternation/quantifier/charClass/anchor/group"))

    redos_text = js_files["js/redos-check.js"]
    has_redos_rules = all(
        token in redos_text for token in ("nested_quantifier", "overlapping_alternation", "adjacent_quantifiers")
    )
    results.append(("redos_rules", has_redos_rules, "nested/overlapping/adjacent"))

    svg_text = js_files["js/railroad-svg.js"]
    results.append(("safe_svg_dom", "createElementNS" in svg_text, "uses createElementNS"))

    app_text = js_files["js/app.js"]
    results.append(("safe_dom_updates", "replaceChildren" in app_text and "addEventListener" in app_text, "safe DOM APIs"))

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    results.append(("readme_mentions_vercel", "vercel --prod" in readme, "vercel deploy doc"))

    return results


def main() -> int:
    checks = run_checks()
    failed = 0
    for name, ok, detail in checks:
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {name}: {detail}")
        if not ok:
            failed += 1
    print(f"\nTotal: {len(checks) - failed}/{len(checks)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
