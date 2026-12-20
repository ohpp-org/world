"""Route tracked changes on the checked-out merge or push commit."""
import json
import os
import re
import subprocess

HOST = set("contracts agent interop pizza marketplace bank insurance cli e2e".split())
ALL = HOST | set("insurance-storage bank-storage transport native independence browser".split())
ROUTES = {
    "demo/agent/": {"agent", "browser"},
    "demo/client-cli/": {"cli", "browser"},
    "demo/interop/alternate/": {"interop", "independence"},
    "demo/mock-apps/node/pizza/": {"pizza", "browser"},
    "demo/mock-apps/node/marketplace/": {"marketplace", "browser"},
    "demo/mock-apps/dotnet/insurance-claims/": {"insurance", "insurance-storage", "browser"},
    "demo/mock-apps/dotnet/bank/": {"bank", "bank-storage", "transport", "browser"},
    "tests/contracts/": set(),
    "tests/e2e/": {"e2e", "browser"},
}


def select(paths):
    selected = {"contracts"}
    for path in paths:
        if path.endswith(".md") or path == "LICENSE":
            continue
        if path in {"demo/interop/independence.mjs", "docker-compose.independence.yml",
                    "docker-compose.substitution.yml"}:
            selected.add("independence")
            continue
        if path.endswith("/FrozenAppendix.json"):
            selected.add("native")
        for prefix, jobs in ROUTES.items():
            if path.startswith(prefix):
                selected.update(jobs)
                break
        else:
            return ALL
    return selected if paths else ALL


def plan(base):
    if not re.fullmatch("[0-9a-f]{40}", base) or base == "0" * 40:
        return ALL
    try:
        subprocess.check_output(["git", "merge-base", "--is-ancestor", base, "HEAD"])
        subprocess.check_output(["git", "cat-file", "-e", base + ":tools/check.py"])
        # A move must trigger both owners, including the deleted source.
        names = subprocess.check_output(["git", "diff", "--no-renames", "--name-only",
                                         "-z", base, "HEAD", "--"])
    except subprocess.CalledProcessError:
        return ALL
    return select([os.fsdecode(name) for name in names.split(b"\0") if name])


if __name__ == "__main__":
    jobs = plan(os.environ.get("BASE", ""))
    print("host=" + " ".join(sorted(jobs & HOST)))
    print("jobs=" + json.dumps(sorted(jobs - HOST)))
