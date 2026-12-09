"""Install the free, per-user macOS collector at six-hour intervals in local time."""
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
    "StartCalendarInterval": [{"Hour": h, "Minute": 0} for h in (0, 6, 12, 18)],
    "StandardErrorPath": str(root / ".local" / "schedule-errors.log"),
}
subprocess.run(["launchctl", "bootout", domain + "/" + label], capture_output=True)
path.write_bytes(plistlib.dumps(job))
subprocess.run(["launchctl", "bootstrap", domain, str(path)], check=True)
print(path)
