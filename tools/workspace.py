"""Create a fresh World stack from tracked edits and exact source revisions."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
# Repository, commit, workspace prefix, required Git paths.
DEPENDENCIES = (
    ("sdk-dotnet", "de290cdc51fe59648813b4ae59375729830b6806", "sdks/dotnet",
     ("src",)),
    ("sdk-node", "6513c62613d7d79ec48c92cee834572773ca5201", "sdks/node",
     ("src", "package.json", "package-lock.json", "tsconfig.json")),
    ("platform", "9d6cfd9422530df106db26c473b8408c41acff8c", "platform",
     ("ca", "observability", "portal", "lab/OHPP.Lab.PostgreSql",
      "resolver", "client-app")),
)
OWNED = ("demo", "platform/landing", "platform/world-database", "scripts", "tests",
         "integration/Makefile", "Directory.Build.props", "global.json", ".dockerignore",
         ".env.example", "README.md", "CONTRIBUTING.md", "LICENSE", "docker-compose.*.yml")


def git(repo, *args):
    return subprocess.check_output(["git", "--no-replace-objects", "-C", repo, *args])


def dependency(destination, name, revision, prefix, paths):
    with tempfile.TemporaryDirectory() as scratch:
        if "OHPP_REPOS" in os.environ:
            source = Path(os.environ["OHPP_REPOS"]).resolve(strict=True) / name
        else:
            source = Path(scratch) / name
            git(ROOT, "init", "-q", "--bare", str(source))
            git(source, "fetch", "-q", "--depth=1", "--no-tags",
                f"https://github.com/ohpp-org/{name}.git", revision)
        if git(source, "rev-parse", "--verify", revision + "^{commit}").decode().strip() != revision:
            raise ValueError(f"Missing {name} revision {revision}")
        archive = Path(scratch) / "source.tar"
        git(source, "archive", "--format=tar", "--output=" + str(archive), revision, "--", *paths)
        target = destination / prefix
        with tarfile.open(archive) as files:
            for member in files:
                if not (member.isdir() or member.isfile()):
                    raise ValueError(f"Unexpected archive entry {member.name}")
                files.extract(member, target, filter="data")
        for path in paths:
            if not (target / path).exists():
                raise ValueError(f"Missing {name}/{path}")


def assemble(destination):
    destination = destination.absolute()
    if any(part.is_symlink() for part in (destination, *destination.parents)):
        raise ValueError("Choose a directory with no symbolic links in its path")
    if destination.resolve().is_relative_to(ROOT):
        raise ValueError("Choose a new directory outside World")
    destination.mkdir(parents=True, mode=0o700, exist_ok=False)
    try:
        for spec in DEPENDENCIES:
            dependency(destination, *spec)
        entries = git(ROOT, "ls-files", "-z", "--", *OWNED).decode()
        for entry in entries.split("\0"):
            if not entry:
                continue
            src = ROOT / entry
            if src.is_symlink() or src.resolve() != src:
                raise ValueError(f"Unexpected link in {entry}")
            if not src.exists():
                continue
            if not src.is_file():
                raise ValueError(f"Expected file at {entry}")
            target = destination / ("Makefile" if entry == "integration/Makefile" else entry)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)
    except BaseException:
        shutil.rmtree(destination)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    assemble(parser.parse_args().destination)
