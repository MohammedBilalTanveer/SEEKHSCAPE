"""Deterministic circuit evaluation (server-side mirror of frontend circuitEngine.ts).

Supported topology: one battery, one bulb, one single-pole switch and any number of
ideal wires between their six named terminals. Wires merge terminals into electrical
nodes (union-find). The bulb filament is always a conductive edge; the switch is a
conductive edge only when closed. This is NOT a general circuit solver: there is no
resistance or current calculation, only reachability between the battery terminals.
"""
from dataclasses import dataclass, field

TERMINALS = ("battery.pos", "battery.neg", "bulb.a", "bulb.b", "switch.a", "switch.b")
BULB = ("bulb.a", "bulb.b")
SWITCH = ("switch.a", "switch.b")


@dataclass
class CircuitResult:
    is_complete: bool
    bulb_on: bool
    short_circuit: bool
    switch_in_series: bool
    status: str
    missing_connections: list[str] = field(default_factory=list)


def normalise_wires(wires: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Drop unknown terminals, self-connections and duplicates (order-insensitive)."""
    seen: set[frozenset[str]] = set()
    clean: list[tuple[str, str]] = []
    for a, b in wires:
        if a == b or a not in TERMINALS or b not in TERMINALS:
            continue
        key = frozenset((a, b))
        if key in seen:
            continue
        seen.add(key)
        clean.append((a, b))
    return clean


def _nodes(wires: list[tuple[str, str]]) -> dict[str, str]:
    parent = {t: t for t in TERMINALS}

    def find(t: str) -> str:
        while parent[t] != t:
            parent[t] = parent[parent[t]]
            t = parent[t]
        return t

    for a, b in wires:
        parent[find(a)] = find(b)
    return {t: find(t) for t in TERMINALS}


def _connected(node: dict[str, str], edges: list[tuple[str, str]]) -> bool:
    adjacency: dict[str, set[str]] = {}
    for a, b in edges:
        adjacency.setdefault(node[a], set()).add(node[b])
        adjacency.setdefault(node[b], set()).add(node[a])
    start, goal = node["battery.pos"], node["battery.neg"]
    stack, seen = [start], {start}
    while stack:
        current = stack.pop()
        if current == goal:
            return True
        for nxt in adjacency.get(current, ()):
            if nxt not in seen:
                seen.add(nxt)
                stack.append(nxt)
    return False


def evaluate(wires: list[tuple[str, str]], switch_on: bool) -> CircuitResult:
    clean = normalise_wires(wires)
    node = _nodes(clean)
    used = {t for pair in clean for t in pair}
    missing = [t for t in TERMINALS if t not in used]

    def path(include_bulb: bool, switch_closed: bool) -> bool:
        edges = ([BULB] if include_bulb else []) + ([SWITCH] if switch_closed else [])
        return _connected(node, edges)

    short_now = path(include_bulb=False, switch_closed=switch_on)
    complete_if_closed = path(True, True) and not path(False, True)
    bulb_on = path(True, switch_on) and not short_now
    switch_in_series = complete_if_closed and not path(True, False)

    if not clean:
        status = "no_wires"
    elif short_now:
        status = "short_circuit"
    elif bulb_on:
        status = "bulb_on"
    elif complete_if_closed:
        status = "switch_open"
    else:
        status = "incomplete"

    return CircuitResult(
        is_complete=complete_if_closed or bulb_on,
        bulb_on=bulb_on,
        short_circuit=short_now,
        switch_in_series=switch_in_series,
        status=status,
        missing_connections=missing,
    )
