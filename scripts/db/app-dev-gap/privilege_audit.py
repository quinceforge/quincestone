"""Disposable source-model effective privilege audit. No hosted connection."""
import os
from rehearse import DB, ANCHOR, HERE, baseline, execute, require, sql

def main():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DATABASE_URL") == DB,
            "Only run in approved disposable Actions database")
    require(execute(["git","rev-parse","HEAD"]) == os.environ.get("SOURCE_SHA"),
            "Unexpected exact source")
    execute(["git","diff","--exit-code",ANCHOR,"HEAD","--","supabase/migrations","supabase/tests"])
    baseline()
    rows = sql((HERE / "privilege-surface.sql").read_text()).splitlines()
    require(len(rows) == 306 and len(set(rows)) == 306, "Unexpected access comparison inventory")
    print("PRIVILEGE_MODEL_BEGIN", flush=True)
    print("\n".join(rows), flush=True)
    print("PRIVILEGE_MODEL_END", flush=True)

if __name__ == "__main__":
    main()
