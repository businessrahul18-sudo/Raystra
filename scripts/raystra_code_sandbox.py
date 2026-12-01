import ast
import json
import sys

BLOCKED_NODES = (ast.Import, ast.ImportFrom, ast.Global, ast.Nonlocal, ast.With, ast.AsyncWith)
BLOCKED_NAMES = {
    "open", "exec", "eval", "compile", "__import__", "input", "breakpoint",
    "globals", "locals", "vars", "getattr", "setattr", "delattr", "dir", "type"
}
SAFE_BUILTINS = {
    "abs": abs, "all": all, "any": any, "bool": bool, "dict": dict,
    "enumerate": enumerate, "float": float, "int": int, "len": len,
    "list": list, "max": max, "min": min, "pow": pow, "range": range,
    "round": round, "set": set, "sorted": sorted, "str": str,
    "sum": sum, "tuple": tuple, "zip": zip, "True": True, "False": False, "None": None
}

def check_ast_safety(code: str):
    tree = ast.parse(code, mode="exec")
    for node in ast.walk(tree):
        if isinstance(node, BLOCKED_NODES):
            raise ValueError(f"Blocked Python construct: {type(node).__name__}")
        if isinstance(node, ast.Name) and (node.id in BLOCKED_NAMES or "__" in node.id):
            raise ValueError(f"Blocked identifier: {node.id}")
        if isinstance(node, ast.Attribute) and "__" in node.attr:
            raise ValueError(f"Blocked attribute access: {node.attr}")
    return tree

def main():
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"ok": False, "error": "Empty payload"}))
        return
    payload = json.loads(raw)
    code = str(payload.get("code", ""))
    fn_name = str(payload.get("functionName", "")).strip()
    tests = payload.get("tests", [])

    if not code or len(code) > 6000 or not fn_name or not isinstance(tests, list) or not tests:
        print(json.dumps({"ok": False, "error": "Provide code, functionName, and non-empty tests."}))
        return

    try:
        tree = check_ast_safety(code)
        env = {"__builtins__": SAFE_BUILTINS}
        exec(compile(tree, "<raystra_sandbox>", "exec"), env, env)
        fn = env.get(fn_name)
        if not callable(fn):
            print(json.dumps({"ok": False, "error": f"Function '{fn_name}' not found or not callable."}))
            return

        results = []
        passed = 0
        for idx, t in enumerate(tests[:12]):
            args = t.get("args", [])
            expected = t.get("expected")
            try:
                actual = fn(*args) if isinstance(args, list) else fn(args)
                ok = actual == expected
                if ok:
                    passed += 1
                results.append({"case": idx + 1, "passed": ok, "expected": expected, "actual": actual})
            except Exception as exc:
                results.append({"case": idx + 1, "passed": False, "expected": expected, "error": str(exc)})

        all_passed = passed == len(results) and len(results) > 0
        print(json.dumps({
            "ok": True,
            "runtime": "python-ast-sandbox",
            "verified": all_passed,
            "passedTests": passed,
            "totalTests": len(results),
            "results": results
        }))
    except Exception as exc:
        print(json.dumps({"ok": False, "runtime": "python-ast-sandbox", "verified": False, "error": str(exc)}))

if __name__ == "__main__":
    main()