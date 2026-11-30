"""Look for credentials in tracked files and in the whole Git history. Prints locations only, never values.

Run from the repository root: python tools/quality/secret_scan.py   (exit code 1 if anything is found)
If backend/.env exists, the real keys in it are searched for as well.
"""
import pathlib
import re
import subprocess
import sys

PATTERNS = {
    "OpenAI key": r"sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}",
    "Google key": r"AIza[0-9A-Za-z_-]{35}|AQ\.[A-Za-z0-9_-]{40,}",
    "GitHub token": r"gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,}",
    "AWS key": r"AKIA[0-9A-Z]{16}",
    "private key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "database URL with password": r"postgres(?:ql)?(?:\+\w+)?://[^\s:/]+:[^\s@]{6,}@",
}


def git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout.decode("utf-8", "replace")


def local_keys() -> list[str]:
    env = pathlib.Path("backend/.env")
    lines = env.read_text(encoding="utf-8").splitlines() if env.exists() else []
    pairs = [line.split("=", 1) for line in lines if "=" in line and not line.startswith("#")]
    return [v.strip() for k, v in pairs if re.search("KEY|TOKEN|SECRET", k) and len(v.strip()) > 15]


def main() -> int:
    found = []
    keys = local_keys()
    tracked = git("ls-files").split("\n")
    found += [("tracked environment file", f) for f in tracked if re.search(r"(^|/)\.env($|\.)", f) and not f.endswith(".env.example")]
    for f in filter(None, tracked):
        p = pathlib.Path(f)
        if not p.is_file() or p.stat().st_size > 20_000_000:
            continue
        text = p.read_bytes().decode("latin-1")
        found += [(name, f) for name, rx in PATTERNS.items() if re.search(rx, text)]
        found += [("a key from backend/.env", f) for k in keys if k[6:30] in text]
    history = git("log", "--all", "-p", "--no-color", "--text", "--", ".", ":!*.glb", ":!*.jpg", ":!*.webp", ":!*.bin", ":!*.hdr", ":!*.pdf", ":!*.mp4", ":!*.webm")
    found += [(f"{name} in Git history", "-") for name, rx in PATTERNS.items() if re.search(rx, history)]
    found += [("a key from backend/.env in Git history", "-") for k in keys if k[6:30] in history]
    for what, where in sorted(set(found)):
        print(f"FOUND {what}: {where}")
    print(f"{len(tracked)} tracked files and {len(history) // 1024} KB of history checked, {len(keys)} local keys searched for: {'FAIL' if found else 'clean'}")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
