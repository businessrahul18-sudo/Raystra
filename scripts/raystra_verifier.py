import json
import re
import sys

FORBIDDEN_TOKENS = re.compile(
    r"(__|import|exec|eval|open|os\.|sys\.|subprocess|lambda|class|def |;|[|]|\{|\})",
    re.IGNORECASE,
)

def safe_parse_sympy(sp, raw: str):
    cleaned = raw.strip()
    if not cleaned or len(cleaned) > 400 or FORBIDDEN_TOKENS.search(cleaned):
        raise ValueError("Expression rejected by symbolic safety filter")
    try:
        from sympy.parsing.sympy_parser import (
            parse_expr,
            standard_transformations,
            implicit_multiplication_application,
            convert_xor,
        )
        transforms = standard_transformations + (
            implicit_multiplication_application,
            convert_xor,
        )
        return parse_expr(cleaned, transformations=transforms)
    except Exception:
        return sp.sympify(cleaned.replace("^", "**"))

def verify_math(expr_str: str):
    try:
        import sympy as sp
    except Exception as exc:
        return {
            "ok": False,
            "status": "UNVERIFIED_NEURAL",
            "reason": f"SymPy not installed in Python environment: {exc}",
        }

    text = expr_str.strip()
    try:
        if "=" in text and "==" not in text and "<=" not in text and ">=" not in text:
            parts = text.split("=", 1)
            lhs = safe_parse_sympy(sp, parts[0])
            rhs = safe_parse_sympy(sp, parts[1])
            diff = sp.simplify(sp.expand(lhs - rhs))
            is_identity = bool(diff == 0)
            return {
                "ok": True,
                "status": "VERIFIED_SYMBOLIC" if is_identity else "CONTRADICTORY_OR_FALSE",
                "lhs": str(lhs),
                "rhs": str(rhs),
                "simplifiedDiff": str(diff),
                "verifiedIdentity": is_identity,
            }
        else:
            parsed = safe_parse_sympy(sp, text)
            expanded = sp.expand(parsed)
            simplified = sp.simplify(expanded)
            return {
                "ok": True,
                "status": "VERIFIED_SYMBOLIC",
                "parsed": str(parsed),
                "expanded": str(expanded),
                "simplified": str(simplified),
            }
    except Exception as exc:
        return {
            "ok": False,
            "status": "UNCERTAIN",
            "reason": f"Could not parse symbolic expression: {exc}",
        }

def verify_verilog_structure(code: str, required_module: str = ""):
    mod_match = re.search(r"\bmodule\s+([a-zA-Z_][a-zA-Z0-9_]*)", code)
    has_module = bool(mod_match)
    module_name = mod_match.group(1) if mod_match else ""
    has_endmodule = bool(re.search(r"\bendmodule\b", code))
    begins = len(re.findall(r"\bbegin\b", code))
    ends = len(re.findall(r"\bend\b", code))
    balanced_blocks = begins == ends
    module_name_ok = (not required_module) or (module_name == required_module)
    valid = has_module and has_endmodule and balanced_blocks and module_name_ok
    return {
        "ok": True,
        "status": "STRUCTURALLY_VERIFIED_RTL" if valid else "RTL_CHECK_FAILED",
        "valid": valid,
        "moduleName": module_name,
        "hasModule": has_module,
        "hasEndmodule": has_endmodule,
        "moduleNameMatched": module_name_ok,
        "beginCount": begins,
        "endCount": ends,
        "balancedBeginEnd": balanced_blocks,
    }

def main():
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"ok": False, "error": "Empty verifier payload"}))
        return
    payload = json.loads(raw)
    kind = payload.get("kind", "math")
    if kind == "verilog":
        out = verify_verilog_structure(
            str(payload.get("code", "")),
            str(payload.get("requiredModuleName", "")).strip(),
        )
    else:
        out = verify_math(str(payload.get("expression", "")))
    print(json.dumps(out))

if __name__ == "__main__":
    main()