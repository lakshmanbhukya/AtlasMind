"""Build or verify the Phase 04 benchmark from the accepted baseline archive."""

import argparse
import csv
from collections import Counter
from hashlib import sha256
import io
import json
from pathlib import Path
from zipfile import ZipFile


BENCHMARK = Path(__file__).resolve().parent
BASELINE = BENCHMARK.parent / "baseline"
CONFIGS = ("C0a", "C0b", "C2")
DATASET_COUNTS = {"sample_supplies": 81, "sample_analytics": 18, "sample_mflix": 1}
ANNOTATION_NAMES = {"0": "CLEAR", "1": "AMBIGUOUS", "": None}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def index_records(rows, *keys):
    indexed = {}
    for row in rows:
        key = tuple(row[field] for field in keys) if len(keys) > 1 else row[keys[0]]
        require(key not in indexed, f"Duplicate record for {key}")
        indexed[key] = row
    return indexed


def read_source(archive, checksums, path):
    data = archive.read(path)
    require(sha256(data).hexdigest() == checksums[path], f"Checksum mismatch for {path}")
    return data.decode("utf-8-sig")


def read_jsonl(content):
    return [json.loads(line) for line in content.splitlines()]


def build_benchmark():
    checksums = {
        path: digest
        for digest, path in (
            line.split("  ", 1)
            for line in (BASELINE / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
        )
    }
    with ZipFile(BASELINE / "accepted-baseline.zip") as archive:
        subset = read_jsonl(read_source(archive, checksums, "eval2/benchmark/e2e_subset.jsonl"))
        split = read_jsonl(read_source(archive, checksums, "eval2/benchmark/test_split.jsonl"))
        sheet = read_source(archive, checksums, "eval2/benchmark/labeling_sheet.csv")
        raw = read_jsonl(read_source(archive, checksums, "eval2/results/e2e_raw.jsonl"))

    queries = index_records(subset, "id")
    annotations = index_records(csv.DictReader(io.StringIO(sheet)), "id")
    test_split = index_records(split, "id")
    records = index_records(raw, "queryId", "config")

    require(len(queries) == 100, "Expected 100 unique subset IDs")
    require(queries.keys() <= test_split.keys() and queries.keys() <= annotations.keys(),
            "Subset IDs are missing from the test split or annotation sheet")
    require(records.keys() == {(query_id, config) for query_id in queries for config in CONFIGS},
            "Expected one accepted record per query and condition")
    require(Counter(row["dataset"] for row in subset) == DATASET_COUNTS,
            "Unexpected database distribution")

    frozen = []
    changes = Counter()
    for query_id, query in queries.items():
        annotation = annotations[query_id]
        merged = test_split[query_id]
        for field in ("dataset", "text", "category"):
            require(query[field] == annotation[field] == merged[field],
                    f"{query_id}: {field} differs across benchmark inputs")
        require(query["scope"] == merged["scope"] == annotation["scope"].split("; "),
                f"{query_id}: scope differs across benchmark inputs")
        for field in ("labelerA", "labelerB"):
            require(merged[field] == ANNOTATION_NAMES[annotation[field]],
                    f"{query_id}: {field} differs from the annotation sheet")

        # The historical merge gives a recorded final decision precedence over Labeler A.
        label = annotation["finalLabel"] or annotation["labelerA"]
        require(label in ("0", "1"), f"{query_id}: no binary human label")
        ambiguous = label == "1"
        require(merged["humanAmbiguous"] is ambiguous, f"{query_id}: merged label mismatch")
        designed_ambiguous = query["originalGptCategory"].startswith("AMB_")
        require(query["humanAmbiguous"] is designed_ambiguous,
                f"{query_id}: subset label differs from the design label")

        for config in CONFIGS:
            record = records[query_id, config]
            for field in ("dataset", "category", "scope", "scopeCapable"):
                require(record[field] == query[field] == merged[field],
                        f"{query_id} ({config}): {field} differs from benchmark inputs")
            require(record["designedAmbiguous"] is designed_ambiguous,
                    f"{query_id} ({config}): design label mismatch")
            require(record["annotatorAmbiguous"] is ambiguous,
                    f"{query_id} ({config}): human label mismatch")

        if designed_ambiguous != ambiguous:
            changes[query["category"], designed_ambiguous, ambiguous] += 1
        frozen.append({
            **query,
            "humanAmbiguous": ambiguous,
            "labelerA": merged["labelerA"],
            "labelerB": merged["labelerB"],
        })

    require(changes == {("AMB_LEX", True, False): 13, ("AMB_PARA", True, False): 4},
            f"Unexpected label changes: {dict(changes)}")
    require(Counter(row["humanAmbiguous"] for row in frozen) == {True: 38, False: 62},
            "Expected 38 ambiguous and 62 clear queries")
    return frozen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="regenerate queries.jsonl")
    args = parser.parse_args()
    rows = build_benchmark()
    content = "".join(
        json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n" for row in rows
    )
    output = BENCHMARK / "queries.jsonl"

    if args.write:
        output.write_bytes(content.encode("utf-8"))
    require(output.is_file() and output.read_text(encoding="utf-8") == content,
            "queries.jsonl differs from the verified inputs. Run with --write to regenerate it.")
    print("Verified 100 unique queries (38 ambiguous, 62 clear), 300 accepted records, and 17 label changes.")
    print(f"queries.jsonl SHA-256 (UTF-8, LF) {sha256(content.encode('utf-8')).hexdigest()}")


if __name__ == "__main__":
    main()
