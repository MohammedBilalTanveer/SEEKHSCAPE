from app.services.circuit_service import evaluate

LOOP = [("battery.pos", "switch.a"), ("switch.b", "bulb.a"), ("bulb.b", "battery.neg")]


def test_no_wires():
    r = evaluate([], switch_on=True)
    assert (r.status, r.bulb_on, r.is_complete) == ("no_wires", False, False)
    assert len(r.missing_connections) == 6


def test_missing_connection():
    r = evaluate(LOOP[:2], switch_on=True)
    assert r.status == "incomplete" and not r.bulb_on
    assert "battery.neg" in r.missing_connections


def test_complete_switch_open():
    r = evaluate(LOOP, switch_on=False)
    assert r.status == "switch_open" and r.is_complete and not r.bulb_on


def test_complete_switch_closed():
    r = evaluate(LOOP, switch_on=True)
    assert r.status == "bulb_on" and r.bulb_on and r.switch_in_series


def test_short_circuit_detected():
    r = evaluate([("battery.pos", "battery.neg")], switch_on=False)
    assert r.short_circuit and not r.bulb_on


def test_bulb_without_switch_glows_but_switch_not_in_series():
    r = evaluate([("battery.pos", "bulb.a"), ("bulb.b", "battery.neg")], switch_on=False)
    assert r.bulb_on and not r.switch_in_series


def test_duplicates_and_self_connections_ignored():
    r = evaluate(LOOP + [("bulb.a", "switch.b"), ("bulb.a", "bulb.a"), ("bogus", "bulb.a")], switch_on=True)
    assert r.bulb_on


def test_mission_two_fault_state_is_off():
    r = evaluate([("battery.pos", "switch.a"), ("switch.b", "bulb.a"), ("bulb.b", "switch.a")], switch_on=True)
    assert not r.bulb_on and r.status == "incomplete"
