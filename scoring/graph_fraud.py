"""Graph-based circular-transaction (round-tripping / layering) detection.

Builds a directed money-flow graph from the SME's bank statement plus
counterparty-network flows, finds cycles that pass through the SME, and keeps
only the ones that behave like a round trip: short time window, and most of
the value coming back. It never reads the synthetic data's ground-truth
`is_circular_flag` label.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Any

import networkx as nx

SME_NODE = "__SME__"
MAX_CYCLE_LEN = 5          # hops, including the legs touching the SME
MAX_WINDOW_DAYS = 30       # whole loop must close within this many days
MIN_RETENTION = 0.85       # money back / money out must be at least this
MAX_RETENTION = 1.05
MIN_LOOP_AMOUNT = 100_000  # ignore small incidental two-way flows
NON_ENTITY_COUNTERPARTIES = {"Salaries", "Rent", "EMI payment"}


@dataclass
class Hop:
    from_entity: str
    to_entity: str
    amount: float
    date: str
    source: str            # "bank" or "network"
    txn_id: str | None = None


@dataclass
class Cycle:
    hops: list[Hop]
    amount_out: float
    amount_back: float
    retention: float
    span_days: int

    @property
    def entities(self) -> list[str]:
        return [h.from_entity for h in self.hops]

    def describe(self) -> str:
        path = " -> ".join(["The business"] + [h.to_entity for h in self.hops[:-1]] + ["The business"])
        return (
            f"{path}: ₹{self.amount_out:,.0f} left and ₹{self.amount_back:,.0f} "
            f"({self.retention:.0%}) returned within {self.span_days} days."
        )


@dataclass
class GraphResult:
    cycles: list[Cycle] = field(default_factory=list)
    circular_txn_ids: set[str] = field(default_factory=set)
    node_count: int = 0
    edge_count: int = 0

    @property
    def flagged(self) -> bool:
        return bool(self.cycles)


def _d(s: str) -> date:
    return date.fromisoformat(s)


def build_graph(sme_id: str, bank_txns: list[dict[str, Any]], flows: list[dict[str, Any]]) -> nx.MultiDiGraph:
    g = nx.MultiDiGraph()
    g.add_node(SME_NODE)
    for t in bank_txns:
        if t["sme_id"] != sme_id or t["counterparty"] in NON_ENTITY_COUNTERPARTIES:
            continue
        a, b = (SME_NODE, t["counterparty"]) if t["direction"] == "debit" else (t["counterparty"], SME_NODE)
        g.add_edge(a, b, key=t["id"], amount=t["amount"], date=t["txn_date"], source="bank", txn_id=t["id"])
    for f in flows:
        g.add_edge(f["from_entity"], f["to_entity"], key=f["id"], amount=f["amount"],
                   date=f["flow_date"], source="network", txn_id=None)
    return g


def _edge_options(g: nx.MultiDiGraph, u: str, v: str) -> list[dict[str, Any]]:
    return [dict(data, u=u, v=v) for data in g.get_edge_data(u, v).values()]


def _validate_cycle(g: nx.MultiDiGraph, nodes: list[str]) -> Cycle | None:
    # rotate so the SME is first, then close the loop
    i = nodes.index(SME_NODE)
    ring = nodes[i:] + nodes[:i]
    pairs = list(zip(ring, ring[1:] + ring[:1]))
    options = [_edge_options(g, u, v) for u, v in pairs]
    best: Cycle | None = None

    def walk(idx: int, chosen: list[dict[str, Any]]) -> None:
        nonlocal best
        if idx == len(options):
            first, last = chosen[0], chosen[-1]
            out_amt, back_amt = first["amount"], last["amount"]
            retention = back_amt / out_amt if out_amt else 0.0
            span = (_d(last["date"]) - _d(first["date"])).days
            if (out_amt >= MIN_LOOP_AMOUNT and MIN_RETENTION <= retention <= MAX_RETENTION
                    and 0 <= span <= MAX_WINDOW_DAYS):
                cand = Cycle(
                    hops=[Hop(e["u"].replace(SME_NODE, "The business"), e["v"].replace(SME_NODE, "The business"),
                              e["amount"], e["date"], e["source"], e["txn_id"]) for e in chosen],
                    amount_out=out_amt, amount_back=back_amt, retention=retention, span_days=span,
                )
                if best is None or cand.retention > best.retention:
                    best = cand
            return
        for e in options[idx]:
            if chosen and _d(e["date"]) < _d(chosen[-1]["date"]):
                continue  # money can't move before it arrived
            walk(idx + 1, chosen + [e])

    walk(0, [])
    return best


def detect_cycles(sme_id: str, bank_txns: list[dict[str, Any]], flows: list[dict[str, Any]]) -> GraphResult:
    g = build_graph(sme_id, bank_txns, flows)
    result = GraphResult(node_count=g.number_of_nodes(), edge_count=g.number_of_edges())
    simple = nx.DiGraph(g)  # collapse parallel edges just to enumerate candidate loops
    for nodes in nx.simple_cycles(simple, length_bound=MAX_CYCLE_LEN):
        if SME_NODE not in nodes or len(nodes) < 2:
            continue
        cycle = _validate_cycle(g, nodes)
        if cycle is not None:
            result.cycles.append(cycle)
            result.circular_txn_ids.update(h.txn_id for h in cycle.hops if h.txn_id)
    result.cycles.sort(key=lambda c: -c.amount_out)
    return result
