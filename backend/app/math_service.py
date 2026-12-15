"""Precision big-integer mathematics tools for DigiBank Security Lab.

Supports up to 300-digit integers passed as strings to preserve exact precision.
"""

from __future__ import annotations

from typing import Any


def _extended_gcd(a: int, b: int) -> tuple[int, int, int, list[dict[str, str]], list[str]]:
    """Run Extended Euclidean Algorithm on integers a, b.

    Returns (gcd, x, y, structured_steps, line_steps) with a*x + b*y = gcd.
    Each division step is formatted as `dividend = q × divisor + r`.
    """
    r0, r1 = a, b
    x0, x1 = 1, 0
    y0, y1 = 0, 1
    steps: list[dict[str, str]] = []
    step_lines: list[str] = []

    while r1 != 0:
        q = r0 // r1
        rem = r0 - q * r1
        eq = f"{r0} = {q} × {r1} + {rem}"
        steps.append(
            {
                "dividend": str(r0),
                "divisor": str(r1),
                "quotient": str(q),
                "remainder": str(rem),
                "equation": eq,
            }
        )
        step_lines.append(eq)
        r0, r1 = r1, rem
        x0, x1 = x1, x0 - q * x1
        y0, y1 = y1, y0 - q * y1

    return r0, x0, y0, steps, step_lines


def compute_gcd_lab(a: int, b: int) -> dict[str, Any]:
    """Tab A: Euclidean GCD + Extended Euclidean Bézout identity."""
    g, x, y, steps, step_lines = _extended_gcd(a, b)
    bezout_eq = f"{g} = {a} × ({x}) + {b} × ({y})"
    return {
        "operation": "gcd",
        "a": str(a),
        "b": str(b),
        "gcd": str(g),
        "x": str(x),
        "y": str(y),
        "bezout_equation": bezout_eq,
        "steps": steps,
        "step_lines": step_lines,
        "summary": f"gcd({a}, {b}) = {g}  |  {bezout_eq}",
    }


def compute_modular_inverse_lab(a: int, n: int) -> dict[str, Any]:
    """Tab B: Modular inverse a^(-1) mod n via Extended Euclidean Algorithm."""
    a_mod = a % n
    if a_mod == 0:
        step = f"{n} = 0 × 0 + {n}"
        return {
            "operation": "inverse",
            "exists": False,
            "a": str(a),
            "n": str(n),
            "gcd": str(n),
            "inverse": None,
            "check_line": None,
            "reason": f"No inverse exists because gcd({a}, {n}) = {n} ≠ 1.",
            "steps": [
                {
                    "dividend": str(n),
                    "divisor": "0",
                    "quotient": "0",
                    "remainder": str(n),
                    "equation": step,
                }
            ],
            "step_lines": [step],
        }

    g, _x, y, steps, step_lines = _extended_gcd(n, a_mod)
    if g != 1:
        return {
            "operation": "inverse",
            "exists": False,
            "a": str(a),
            "n": str(n),
            "gcd": str(g),
            "inverse": None,
            "check_line": None,
            "reason": f"No inverse exists because gcd({a}, {n}) = {g} ≠ 1.",
            "steps": steps,
            "step_lines": step_lines,
        }

    d = y % n
    check_val = (a * d) % n
    check_line = f"{a} × {d} mod {n} = {check_val}"
    return {
        "operation": "inverse",
        "exists": True,
        "a": str(a),
        "n": str(n),
        "gcd": "1",
        "inverse": str(d),
        "check_line": check_line,
        "reason": f"Inverse exists because gcd({a}, {n}) = 1.",
        "steps": steps,
        "step_lines": step_lines,
    }


def compute_modular_power_lab(base: int, exponent: int, n: int) -> dict[str, Any]:
    """Tab C: base^exponent mod n using square-and-multiply, supporting negative exponents."""
    inverse_used: str | None = None
    inv_steps: list[str] = []

    if exponent < 0:
        inv_res = compute_modular_inverse_lab(base, n)
        if not inv_res["exists"]:
            return {
                "operation": "power",
                "exists": False,
                "base": str(base),
                "exponent": str(exponent),
                "n": str(n),
                "result": None,
                "inverse_used": None,
                "gcd": inv_res["gcd"],
                "reason": (
                    f"Cannot evaluate negative exponent {exponent}: {base} has no modular inverse "
                    f"mod {n} because gcd({base}, {n}) = {inv_res['gcd']} ≠ 1."
                ),
                "bit_table": [],
                "step_lines": inv_res["step_lines"],
            }
        effective_base = int(inv_res["inverse"])
        inverse_used = inv_res["inverse"]
        inv_steps = [
            f"Negative exponent: computed base⁻¹ mod {n} = {inverse_used} ({inv_res['check_line']})"
        ]
    else:
        effective_base = base % n

    abs_exp = abs(exponent)
    bit_table: list[dict[str, Any]] = []
    step_lines: list[str] = list(inv_steps)

    if abs_exp == 0:
        acc = 1 % n
        sq_val = effective_base % n
        bit_table.append(
            {
                "bit_index": 0,
                "bit": 0,
                "power_label": "2^0",
                "squared_value": str(sq_val),
                "running_result": str(acc),
                "multiplied": False,
            }
        )
        step_lines.append(f"bit 0 = 0 | sq = {sq_val} | result = {acc}")
    else:
        cur = effective_base % n
        acc = 1
        for i in range(abs_exp.bit_length()):
            bit = (abs_exp >> i) & 1
            sq_val = cur
            if bit == 1:
                acc = (acc * cur) % n
            bit_table.append(
                {
                    "bit_index": i,
                    "bit": bit,
                    "power_label": f"2^{i}",
                    "squared_value": str(sq_val),
                    "running_result": str(acc),
                    "multiplied": bool(bit),
                }
            )
            action = f"multiply -> {acc}" if bit else f"skip -> {acc}"
            step_lines.append(f"bit {i} = {bit} (2^{i}) | sq = {sq_val} | {action}")
            cur = (cur * cur) % n

    return {
        "operation": "power",
        "exists": True,
        "base": str(base),
        "exponent": str(exponent),
        "n": str(n),
        "result": str(acc),
        "inverse_used": inverse_used,
        "equation": f"{base}^{exponent} mod {n} = {acc}",
        "reason": None,
        "bit_table": bit_table,
        "step_lines": step_lines,
    }
