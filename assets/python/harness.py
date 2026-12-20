"""Runs a candidate's code against one test case and checks the answer.

The page (in Pyodide) and tools/validate.py (in CPython) both use it. A challenge file
says how to call the code and how to check it; every key is optional:

  "types":   {"args": ["ListNode", null, ...], "return": "TreeNode"}
             converts JSON to and from ListNode, TreeNode and Node (graph): a list is
             [1,2,3]; a tree is LeetCode's level order [3,9,20,null,null,15,7]; a graph is
             an adjacency list [[2,4],[1,3],...] of nodes 1..n. "float" keeps a whole number
             a float: the page's JavaScript sends 2.0 as 2, which Python would read as an int.
  "inPlace": 0          the answer is argument 0 after the call (the method returns nothing)
  "design":  true       a class-design problem: args are [operations, arguments], as on
                        LeetCode; the answer is the list of what each call returned
  "compare": "exact" (default) | "unordered" (a list in any order) |
             "unordered-deep" (a list of lists, both in any order) | "float" (within 1e-5)
  "checker": Python source defining check(args, result, expected) -> bool, for problems
             with more than one right answer
  "driver":  Python source defining run(ns, method, args) -> answer, for anything else
             (interactive APIs, cycles, two lists sharing nodes): ns is the candidate's
             namespace, method their method (None if missing)
"""
import contextlib
import io
import json
import math
import traceback

# What LeetCode's Python 3 already has in scope, so the same solutions run here.
PRELUDE = """
from typing import *
import collections, heapq, bisect, math, itertools, functools, string, re, random, operator
from collections import *
from heapq import *
from bisect import *
from functools import *
from itertools import *
from math import inf, gcd, sqrt, ceil, floor, log2, comb
"""


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

    def __repr__(self):
        return "ListNode(%r)" % (self.val,)


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

    def __repr__(self):
        return "TreeNode(%r)" % (self.val,)


class Node:
    """A graph node, as in Clone Graph."""
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []

    def __repr__(self):
        return "Node(%r)" % (self.val,)


MAX_NODES = 200000   # a longer list than this is reported as a cycle


def build_list(values):
    head = cur = ListNode()
    for v in values or []:
        cur.next = ListNode(v)
        cur = cur.next
    return head.next


def list_values(head):
    out = []
    while head is not None:
        if len(out) > MAX_NODES:
            raise ValueError("the returned list does not end (it has a cycle)")
        out.append(head.val)
        head = head.next
    return out


def build_tree(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    queue, i = [root], 1
    for node in queue:
        if i >= len(values):
            break
        if values[i] is not None:
            node.left = TreeNode(values[i])
            queue.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = TreeNode(values[i])
            queue.append(node.right)
        i += 1
    return root


def tree_values(root):
    out, queue = [], [root]
    for node in queue:
        if len(queue) > MAX_NODES:
            raise ValueError("the returned tree does not end (a node is reached twice)")
        if node is None:
            out.append(None)
        else:
            out.append(node.val)
            queue.append(node.left)
            queue.append(node.right)
    while out and out[-1] is None:
        out.pop()
    return out


def build_graph(adjacency):
    if not adjacency:
        return None
    nodes = [Node(i + 1) for i in range(len(adjacency))]
    for node, near in zip(nodes, adjacency):
        node.neighbors = [nodes[j - 1] for j in near]
    return nodes[0]


def graph_values(node):
    if node is None:
        return []
    seen, queue = {node.val: node}, [node]
    for n in queue:
        for m in n.neighbors:
            if m.val not in seen:
                seen[m.val] = m
                queue.append(m)
    return [sorted(m.val for m in seen[v].neighbors) for v in sorted(seen)]


TO_PY = {"ListNode": build_list, "TreeNode": build_tree, "Node": build_graph, "float": float}
TO_JSON = {"ListNode": list_values, "TreeNode": tree_values, "Node": graph_values}


def plain(value):
    """The answer as JSON values: tuples and sets become lists."""
    return json.loads(json.dumps(value, default=lambda o: sorted(o) if isinstance(o, (set, frozenset)) else list(o)))


def _key(v):
    return json.dumps(v, sort_keys=True)


def same(a, b, mode):
    if mode == "float":
        if isinstance(a, list) and isinstance(b, list):
            return len(a) == len(b) and all(same(x, y, "float") for x, y in zip(a, b))
        if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
            return math.isclose(a, b, rel_tol=1e-5, abs_tol=1e-5)
        return a == b
    if mode == "unordered" and isinstance(a, list) and isinstance(b, list):
        return sorted(map(_key, a)) == sorted(map(_key, b))
    if mode == "unordered-deep" and isinstance(a, list) and isinstance(b, list):
        norm = lambda xs: sorted(_key(sorted(map(_key, x)) if isinstance(x, list) else x) for x in xs)
        return norm(a) == norm(b)
    return _key(a) == _key(b)


_ns = {}
_spec = {}
_tools = {}


def load_user(code, spec_json="{}"):
    """Runs the candidate's code once; each case then calls into it."""
    global _ns, _spec, _tools
    _spec = json.loads(spec_json)
    _ns = {"__name__": "__main__", "ListNode": ListNode, "TreeNode": TreeNode, "Node": Node}
    exec(PRELUDE, _ns)
    exec(compile(code, "solution.py", "exec"), _ns)
    _tools = {"ListNode": ListNode, "TreeNode": TreeNode, "Node": Node, "build_list": build_list,
              "list_values": list_values, "build_tree": build_tree, "tree_values": tree_values,
              "build_graph": build_graph, "graph_values": graph_values, "plain": plain}
    exec(PRELUDE, _tools)
    for k in ("driver", "checker"):
        if _spec.get(k):
            exec(compile(_spec[k], "<challenge %s>" % k, "exec"), _tools)


def _method(fn):
    if "Solution" in _ns:
        return getattr(_ns["Solution"](), fn, None)
    return _ns.get(fn)


def _answer(args):
    spec = _spec
    fn = spec.get("function")
    if spec.get("driver"):
        return _tools["run"](_ns, _method(fn), args)
    if spec.get("design"):
        ops, vals = args
        if ops[0] not in _ns:
            raise NameError("Define class %s" % ops[0])
        obj = _ns[ops[0]](*vals[0])
        out = [None]
        for op, a in zip(ops[1:], vals[1:]):
            out.append(getattr(obj, op)(*a))
        return out
    method = _method(fn)
    if method is None:
        raise NameError("Define class Solution with method %s" % fn)
    types = spec.get("types") or {}
    arg_types = types.get("args") or []
    call = [TO_PY[t](a) if t in TO_PY else a for t, a in zip(arg_types + [None] * len(args), args)]
    res = method(*call)
    if spec.get("inPlace") is not None:
        res = call[spec["inPlace"]]
        t = arg_types[spec["inPlace"]] if spec["inPlace"] < len(arg_types) else None
        return TO_JSON[t](res) if t in TO_JSON else res
    rt = types.get("return")
    return TO_JSON[rt](res) if rt in TO_JSON else res


def run_case(case_json):
    """case: {"args": [...], "expected": ...} -> {"ok", "result", "pass", "stdout"} or the error."""
    case = json.loads(case_json)
    args = json.loads(json.dumps(case["args"]))   # a copy: the candidate may change it
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            res = plain(_answer(args))
        if _spec.get("checker"):
            ok = bool(_tools["check"](json.loads(json.dumps(case["args"])), res, case.get("expected")))
        else:
            ok = same(res, case.get("expected"), _spec.get("compare", "exact"))
        return json.dumps({"ok": True, "result": res, "pass": ok, "stdout": out.getvalue()})
    except BaseException:
        tb = traceback.format_exc().splitlines()
        # drop the harness's frames, keep the candidate's
        keep = [l for l in tb if "harness" not in l and "<exec>" not in l]
        return json.dumps({"ok": False, "error": "\n".join(keep[-12:]), "stdout": out.getvalue()})
