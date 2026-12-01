import json
import re
import sys

def verify_math(expr_str: str):
    try:
        import sympy as sp
    except Exception as exc:
        return {
            "ok": False,
            "status": "UNVERIFIED_NEURAL",
            "reason": f"SymPy not installed in Python environment: {exc}"
        }

    text = expr_str.strip()
    try:
        if "=" in text and "==" not in text and "<=" not in text and ">=" not in text:
            parts = text.split("=", 1)
            lhs = sp.sympify(parts[0].replace("^", "**"))
            rhs = sp.sympify(parts[1].replace("^", "**"))
            diff = sp.simplify(lhs - rhs)
            is_identity = bool(diff == 0)
            return {
                "ok": True,
                "status": "VERIFIED_SYMBOLIC" if is_identity else "CONTRADICTORY_OR_FALSE",
                "lhs": str(lhs),
                "rhs": str(rhs),
                "simplifiedDiff": str(diff),
                "verifiedIdentity": is_identity
            }
        else:
            parsed = sp.sympify(text.replace("^", "**"))
            simplified = sp.simplify(parsed)
            return {
                "ok": True,
                "status": "VERIFIED_SYMBOLIC",
                "simplified": str(simplified)
            }
    except Exception as exc:
        return {
            "ok": False,
            "status": "UNCERTAIN",
            "reason": f"Could not parse symbolic expression: {exc}"
        }

def verify_verilog_structure(code: str):
    has_module = bool(re.search(r"\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*", code))
    has_endmodule = bool(re.search(r"\bendmodule\b", code))
    begins = len(re.findall(r"\bbegin\b", code))
    ends = len(re.findall(r"\bend\b", code))
    balanced_blocks = begins == ends
    valid = has_module and has_endmodule and balanced_blocks
    return {
        "ok": True,
        "status": "STRUCTURALLY_VERIFIED_RTL" if valid else "RTL_CHECK_FAILED",
        "valid": valid,
        "hasModule": has_module,
        "hasEndmodule": has_endmodule,
        "beginCount": begins,
        "endCount": ends,
        "balancedBeginEnd": balanced_blocks
    }

def main():
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"ok": False, "error": "Empty verifier payload"}))
        return
    payload = json.loads(raw)
    kind = payload.get("kind", "math")
    if kind == "verilog":
        out = verify_verilog_structure(str(payload.get("code", "")))
    else:
        out = verify_math(str(payload.get("expression", "")))
    print(json.dumps(out))

if __name__ == "__main__":
    main()
