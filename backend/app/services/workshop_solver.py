"""Server-side mirror of frontend/src/features/workshop/solver.ts and missions.ts (success checks).

Deterministic DC nodal analysis with the same simplified component models. Used to re-verify
Circuit Workshop mission completion; the client's own success flag is never trusted.
"""
import math
from dataclasses import dataclass, field

BATTERY_R, BULB_R, BULB_P_FULL = 0.5, 6.0, 6.0
LED_VF, LED_RON, LED_MIN_A, LED_MAX_A = 2.0, 5.0, 0.001, 0.03
SWITCH_R, FUSE_R, AMMETER_R, VOLTMETER_R = 0.01, 0.05, 0.05, 1e6
SHORT_A, GMIN = 4.0, 1e-9


@dataclass
class Part:
    id: str
    kind: str
    value: float | None = None
    closed: bool | None = None
    reversed: bool | None = None
    blown: bool | None = None
    rating: float | None = None


@dataclass
class PartResult:
    current: float
    voltage: float
    brightness: float
    lit: bool
    overcurrent: bool
    blown: bool


@dataclass
class SolveResult:
    parts: dict[str, PartResult] = field(default_factory=dict)
    blown_fuses: list[str] = field(default_factory=list)
    short_circuit: bool = False
    battery_current: float = 0.0
    terminal_voltage: float = 0.0


def _solve_linear(a: list[list[float]], b: list[float]) -> list[float]:
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        piv = max(range(c, n), key=lambda r: abs(m[r][c]))
        m[c], m[piv] = m[piv], m[c]
        d = m[c][c] or 1e-18
        for r in range(n):
            if r != c and m[r][c]:
                f = m[r][c] / d
                for k in range(c, n + 1):
                    m[r][k] -= f * m[c][k]
    return [m[i][n] / (m[i][i] or 1e-18) for i in range(n)]


def solve(parts: list[Part], wires: list[tuple[str, str]]) -> SolveResult:
    terminals = [f"{p.id}.{e}" for p in parts for e in ("a", "b")]
    known = set(terminals)
    parent = {t: t for t in terminals}

    def find(t: str) -> str:
        while parent[t] != t:
            parent[t] = parent[parent[t]]
            t = parent[t]
        return t

    for a, b in wires:
        if a != b and a in known and b in known:
            parent[find(a)] = find(b)

    battery = next((p for p in parts if p.kind == "battery"), None)
    ground = find(f"{battery.id}.b") if battery else find(terminals[0])
    nodes = [n for n in dict.fromkeys(find(t) for t in terminals) if n != ground]
    index = {n: i for i, n in enumerate(nodes)}
    blown = {p.id for p in parts if p.kind == "fuse" and p.blown}
    led_on = {p.id: False for p in parts if p.kind == "led"}

    def ends(p: Part) -> tuple[str, str]:
        a, b = f"{p.id}.a", f"{p.id}.b"
        return (b, a) if p.kind == "led" and p.reversed else (a, b)

    def conductance(p: Part) -> float | None:
        k = p.kind
        if k == "battery":
            return 1 / BATTERY_R
        if k == "bulb":
            return 1 / BULB_R
        if k in ("resistor", "rheostat"):
            return 1 / max(p.value if p.value is not None else 10, 0.01)
        if k == "switch":
            return 1 / SWITCH_R if p.closed else None
        if k == "fuse":
            return None if p.id in blown else 1 / FUSE_R
        if k == "ammeter":
            return 1 / AMMETER_R
        if k == "voltmeter":
            return 1 / VOLTMETER_R
        if k == "led":
            return 1 / LED_RON if led_on[p.id] else GMIN
        return None

    v: list[float] = []

    def volt(t: str) -> float:
        i = index.get(find(t))
        return 0.0 if i is None else v[i]

    for _ in range(40):
        n = len(nodes)
        g = [[0.0] * n for _ in range(n)]
        cur = [0.0] * n
        for i in range(n):
            g[i][i] += GMIN

        def stamp(a: str, b: str, gg: float) -> None:
            ia, ib = index.get(find(a)), index.get(find(b))
            if ia is not None:
                g[ia][ia] += gg
            if ib is not None:
                g[ib][ib] += gg
            if ia is not None and ib is not None:
                g[ia][ib] -= gg
                g[ib][ia] -= gg

        def inject(t: str, amps: float) -> None:
            i = index.get(find(t))
            if i is not None:
                cur[i] += amps

        for p in parts:
            gg = conductance(p)
            if gg is None:
                continue
            a, b = ends(p)
            stamp(a, b, gg)
            if p.kind == "battery":
                emf = p.value if p.value is not None else 6
                inject(a, emf * gg)
                inject(b, -emf * gg)
            if p.kind == "led" and led_on[p.id]:
                inject(a, LED_VF * gg)
                inject(b, -LED_VF * gg)
        v = _solve_linear(g, cur) if n else []

        changed = False
        for p in parts:
            if p.kind == "led":
                a, b = ends(p)
                vak = volt(a) - volt(b)
                if not led_on[p.id] and vak > LED_VF + 1e-9:
                    led_on[p.id], changed = True, True
                elif led_on[p.id] and (vak - LED_VF) / LED_RON < 0:
                    led_on[p.id], changed = False, True
        if changed:
            continue
        worst = None
        for p in parts:
            if p.kind == "fuse" and p.id not in blown:
                a, b = ends(p)
                over = abs((volt(a) - volt(b)) / FUSE_R) / (p.rating or 1)
                if over > 1 and (worst is None or over > worst[1]):
                    worst = (p.id, over)
        if worst:
            blown.add(worst[0])
            continue
        break

    res = SolveResult(blown_fuses=sorted(blown))
    for p in parts:
        a, b = ends(p)
        vv = volt(a) - volt(b)
        gg = conductance(p)
        if p.kind == "battery":
            current = ((p.value if p.value is not None else 6) - vv) / BATTERY_R
            res.battery_current, res.terminal_voltage = current, vv
        elif p.kind == "led":
            current = max(0.0, (vv - LED_VF) / LED_RON) if led_on[p.id] else 0.0
        else:
            current = vv * gg if gg is not None else 0.0
        power = 0.0 if p.kind == "battery" else abs(vv * current)
        lit = power / BULB_P_FULL > 0.05 if p.kind == "bulb" else (current >= LED_MIN_A if p.kind == "led" else False)
        bright = min(1.0, power / BULB_P_FULL) if p.kind == "bulb" else (min(1.0, current / 0.02) if p.kind == "led" else 0.0)
        voltage = vv if p.kind == "led" else volt(f"{p.id}.a") - volt(f"{p.id}.b")
        res.parts[p.id] = PartResult(current, voltage, bright if lit else 0.0, lit, p.kind == "led" and current > LED_MAX_A, p.kind == "fuse" and p.id in blown)
    res.short_circuit = res.battery_current > SHORT_A
    return res


def check(mission_id: str, parts: list[Part], wires: list[tuple[str, str]], obs: dict) -> tuple[bool, str]:
    """Re-check the deterministic success condition for a Circuit Workshop mission."""
    r = solve(parts, wires)
    p = r.parts
    vt = r.terminal_voltage
    if mission_id == "circuits_led":
        led = p.get("led")
        ok = bool(led and led.lit and not led.overcurrent)
        return ok, "ok" if ok else "led_not_safely_lit"
    if mission_id == "circuits_series_parallel":
        bulbs = [p[k] for k in ("b1", "b2") if k in p]
        parallel = len(bulbs) == 2 and all(b.lit and abs(b.voltage) > 0.85 * vt for b in bulbs)
        ok = parallel and bool(obs.get("saw_series"))
        return ok, "ok" if ok else "needs_series_then_parallel"
    if mission_id == "circuits_ohms_law":
        am, vm, res = p.get("am"), p.get("vm"), p.get("r1")
        meters_ok = bool(am and vm and res and abs(res.current) > 0.001 and abs(abs(am.current) - abs(res.current)) < 0.002 and abs(abs(vm.voltage) - abs(res.voltage)) < 0.03)
        readings = obs.get("readings") or []
        r_vals = {round(float(x.get("resistance", 0)), 3) for x in readings}
        volts = {round(float(x.get("volts", 0)), 3) for x in readings}
        # Each reading must be consistent with Ohm's law for its resistor (within 5 %).
        consistent = all(x.get("meterI", 0) > 0 and abs(x["meterV"] / x["meterI"] - x["resistance"]) <= 0.05 * x["resistance"] for x in readings)
        ok = meters_ok and len(readings) >= 3 and len(volts) >= 3 and len(r_vals) == 1 and consistent
        return ok, "ok" if ok else "needs_valid_meters_and_three_readings"
    if mission_id == "circuits_dimmer":
        rh, b1, am = p.get("rh"), p.get("b1"), p.get("am")
        series = bool(rh and b1 and am and abs(b1.current) > 0.01 and abs(abs(rh.current) - abs(b1.current)) < 0.005 and abs(abs(am.current) - abs(b1.current)) < 0.005)
        ranged = float(obs.get("max_brightness", 0)) - float(obs.get("min_brightness", 1)) >= 0.4
        ok = series and ranged
        return ok, "ok" if ok else "needs_series_dimmer_and_adjustment"
    if mission_id == "circuits_short":
        ok = "fu" in p and not p["fu"].blown and p.get("b1") is not None and p["b1"].lit
        return ok, "ok" if ok else "short_or_blown_fuse"
    return False, "unknown_mission"


# Server-owned mission definitions: kinds, ratings and fixed values come from here, never from the client.
MISSION_PARTS: dict[str, list[Part]] = {
    "circuits_led": [Part("bat", "battery", 6), Part("r1", "resistor", 150), Part("led", "led")],
    "circuits_series_parallel": [Part("bat", "battery", 6), Part("b1", "bulb"), Part("b2", "bulb")],
    "circuits_ohms_law": [Part("bat", "battery", 3), Part("r1", "resistor", 20), Part("am", "ammeter"), Part("vm", "voltmeter")],
    "circuits_dimmer": [Part("bat", "battery", 6), Part("rh", "rheostat", 0), Part("b1", "bulb"), Part("am", "ammeter")],
    "circuits_short": [Part("bat", "battery", 6), Part("fu", "fuse", rating=2), Part("sw", "switch", closed=True), Part("b1", "bulb")],
}

ADJUSTABLE = {
    ("circuits_ohms_law", "bat"): lambda v: v in (1.5, 3.0, 4.5, 6.0, 7.5, 9.0),
    ("circuits_ohms_law", "r1"): lambda v: v in (10.0, 20.0, 50.0),
    ("circuits_dimmer", "rh"): lambda v: 0 <= v <= 24,
}


def build_parts(mission_id: str, client_parts: list[dict]) -> list[Part] | None:
    """Merge the student's adjustable settings into the server's own part list. None if invalid."""
    base = MISSION_PARTS.get(mission_id)
    if base is None:
        return None
    by_id = {str(c.get("id")): c for c in client_parts}
    parts: list[Part] = []
    for b in base:
        c = by_id.get(b.id, {})
        part = Part(b.id, b.kind, b.value, b.closed, b.reversed, b.blown, b.rating)
        if c.get("value") is not None and (mission_id, b.id) in ADJUSTABLE:
            try:
                val = float(c["value"])
            except (TypeError, ValueError):
                return None
            if not math.isfinite(val) or not ADJUSTABLE[(mission_id, b.id)](val):
                return None
            part.value = val
        if b.kind == "switch" and c.get("closed") is not None:
            part.closed = bool(c["closed"])
        if b.kind == "led" and c.get("reversed") is not None:
            part.reversed = bool(c["reversed"])
        if b.kind == "fuse":
            part.blown = bool(c.get("blown"))
        parts.append(part)
    return parts
