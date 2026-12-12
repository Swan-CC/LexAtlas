"""Install the per-user macOS collector on Monday mornings in local time."""
import os
from pathlib import Path
import plistlib
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
label = "org.lexatlas.public-news"
domain = "gui/%s" % os.getuid()
agents = Path.home() / "Library" / "LaunchAgents"
agents.mkdir(parents=True, exist_ok=True)
(root / ".local").mkdir(exist_ok=True)
path = agents / (label + ".plist")
job = {
    "Label": label,
    "ProgramArguments": [sys.executable, str(root / "collector" / "collect.py"), "collect"],
    "WorkingDirectory": str(root),
    "StartCalendarInterval": {"Weekday": 1, "Hour": 8, "Minute": 0},
    "StandardErrorPath": str(root / ".local" / "schedule-errors.log"),
}
subprocess.run(["launchctl", "bootout", domain + "/" + label], capture_output=True)
path.write_bytes(plistlib.dumps(job))
subprocess.run(["launchctl", "bootstrap", domain, str(path)], check=True)
print(path)
