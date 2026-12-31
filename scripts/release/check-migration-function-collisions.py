#!/usr/bin/env python3
"""Read-only exact-Git migration function collision audit.

No database connections. Exit nonzero if historical migrations missing from the
candidate redefine a function already defined by the candidate's added migrations.
"""
import re
import subprocess
import sys

HISTORICAL = "e1e5d7308622034b2516d872e65ac88f34fa555b"
CANDIDATE = "HEAD"
FUNCTION = re.compile(r"create\s+or\s+replace\s+function\s+([\w.]+)\s*\(", re.I)

def git(*args):
    return subprocess.check_output(["git", *args], text=True)

def files(rev):
    output = git("ls-tree", "-r", "--name-only", rev, "--", "supabase/migrations/")
    return {x for x in output.splitlines() if x.endswith(".sql")}

def definitions(rev, paths):
    found = {}
    for path in sorted(paths):
        source = git("show", f"{rev}:{path}")
        for name in FUNCTION.findall(source):
            found.setdefault(name.lower(), []).append(path)
    return found

old = files(HISTORICAL)
new = files(CANDIDATE)
missing = old - new
added = new - old
historic_defs = definitions(HISTORICAL, missing)
candidate_defs = definitions(CANDIDATE, added)
overlap = sorted(set(historic_defs) & set(candidate_defs))
print(f"historical_missing={len(missing)} candidate_added={len(added)} function_collisions={len(overlap)}")
for name in overlap:
    print(f"COLLISION {name}")
    for path in historic_defs[name]:
        print(f"  historical: {path}")
    for path in candidate_defs[name]:
        print(f"  candidate: {path}")
if overlap:
    sys.exit("BLOCKED: overlapping SQL function definitions require reviewed ordering and authority")
