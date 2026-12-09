"""Reads a JMeter results file (.jtl, CSV) and fails if the shop missed its targets.

Targets per request type: no errors, 95% of responses under P95_MS (default 500 ms).
Prints a table, also to the GitHub job summary when GITHUB_STEP_SUMMARY is set.
Usage: python check_results.py results.jtl [--p95 500]
"""
import argparse
import csv
import math
import os
import sys
from collections import defaultdict


def percentile(values, share):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(share * len(ordered)) - 1)]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("results")
    parser.add_argument("--p95", type=int, default=int(os.environ.get("P95_MS", 500)))
    args = parser.parse_args(argv)

    times, errors = defaultdict(list), defaultdict(int)
    with open(args.results, newline="", encoding="utf-8") as file:
        for row in csv.DictReader(file):
            times[row["label"]].append(int(row["elapsed"]))
            errors[row["label"]] += row["success"] != "true"
    if not times:
        print("Fișierul de rezultate e gol.")
        return 1

    lines = ["| cerere | cereri | erori | medie ms | p95 ms | rezultat |", "|---|---|---|---|---|---|"]
    failed = False
    for label, values in times.items():
        p95, rate = percentile(values, 0.95), errors[label] / len(values)
        ok = errors[label] == 0 and p95 <= args.p95
        failed |= not ok
        lines.append(f"| {label} | {len(values)} | {rate:.1%} | {sum(values) / len(values):.0f} | {p95} | {'OK' if ok else 'PICAT'} |")
    total = sum(len(v) for v in times.values())
    lines.append(f"\nTotal: {total} cereri; țintă: 0 erori și p95 ≤ {args.p95} ms.")
    report = "\n".join(lines)
    print(report)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write("## Test de încărcare (JMeter)\n\n" + report + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
