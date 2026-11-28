# coding=utf-8
"""The programs using the most CPU and memory on the computer OctoPrint runs on, for the
Processes page (Health's header). Read from /proc, so Linux only; no extra packages.

Processes are added together per program, because one program often runs as several
(Chromium has a process per tab, one for the GPU and helpers) and the person at the screen
wants to know what is using the machine, not which pid. For each program:

- cpu: its share of the whole machine (all cores = 100 %, like Health's CPU meter) since the
  previous call, or None on the first call and after a long gap;
- mem: its private memory (resident minus shared pages). That adds up across processes,
  where RSS would count shared libraries once per process and could top the RAM fitted.

Only program names leave this module, never command lines: those can carry passwords.
"""
from __future__ import absolute_import, unicode_literals

import os
import time

from .sysinfo import parse_cpu_times

TOP = 5            # programs per ranking; the response is the top by CPU plus the top by memory
PF_KTHREAD = 0x00200000  # /proc/<pid>/stat flags: a kernel thread, which has no memory of its own
_MIN_GAP = 0.5     # seconds; two screens asking together share one answer
_MAX_GAP = 15.0    # seconds; CPU averaged over longer says little about now
# interpreters show up under their own name, so take the script's name from the command line
_INTERPRETERS = ("python", "node", "perl", "ruby", "sh", "bash")

try:
    PAGE = os.sysconf("SC_PAGE_SIZE")
except (AttributeError, ValueError, OSError):
    PAGE = 4096


def _read(path):
    try:
        with open(path, "rb") as f:
            return f.read()
    except (IOError, OSError):
        return None


def parse_stat(data):
    """(comm, flags, utime + stime ticks) from the bytes of /proc/<pid>/stat, or None."""
    try:
        text = data.decode("utf-8", "replace")
        # comm may itself contain spaces and parentheses, so cut at the last ")"
        start, end = text.index("("), text.rindex(")")
        fields = text[end + 2:].split()
        return text[start + 1:end], int(fields[6]), int(fields[11]) + int(fields[12])
    except (AttributeError, ValueError, IndexError):
        return None


def parse_statm(data, page=PAGE):
    """Private resident bytes (resident minus shared pages) from /proc/<pid>/statm."""
    try:
        cols = data.split()
        return max(0, int(cols[1]) - int(cols[2])) * page
    except (AttributeError, ValueError, IndexError):
        return 0


def script_name(cmdline):
    """'octoprint' from b'/usr/bin/python3\\0/home/pi/oprint/bin/octoprint\\0serve\\0' (the
    bytes of /proc/<pid>/cmdline), the module after -m, or None for inline code (-c)."""
    args = [a.decode("utf-8", "replace") for a in (cmdline or b"").split(b"\0") if a]
    it = iter(args[1:])
    for arg in it:
        if arg == "-m":
            return next(it, None)
        if arg == "-c":
            return None
        if not arg.startswith("-"):
            return os.path.basename(arg) or None
    return None


def label(pid, comm, own_pid):
    """The name a program is listed under."""
    if pid == own_pid:
        return "OctoPrint"
    if comm.startswith(("chromium", "chrome")):
        return "Chromium"
    if comm.rstrip("0123456789.") in _INTERPRETERS:
        name = script_name(_read("/proc/%d/cmdline" % pid))
        if name:
            return name[:32]
    return comm


def snapshot():
    """{pid: (name, cpu ticks, private bytes)} for every process but kernel threads, or None
    without /proc."""
    try:
        entries = os.listdir("/proc")
    except OSError:
        return None
    own = os.getpid()
    snap = {}
    for entry in entries:
        if not entry.isdigit():
            continue
        pid = int(entry)
        stat = parse_stat(_read("/proc/%d/stat" % pid))
        statm = _read("/proc/%d/statm" % pid)
        if stat is None or statm is None:
            continue  # it ended while we looked
        comm, flags, ticks = stat
        if flags & PF_KTHREAD:
            continue
        snap[pid] = (label(pid, comm, own), ticks, parse_statm(statm))
    return snap


def group(snap, before=None, elapsed=0):
    """Programs from a snapshot: [{'name', 'count', 'cpu', 'mem'}]. cpu (% of the machine)
    is the ticks used since `before`, the snapshot taken `elapsed` machine ticks earlier."""
    programs = {}
    used = {}
    for pid, (name, ticks, mem) in snap.items():
        p = programs.setdefault(name, {"name": name, "count": 0, "cpu": None, "mem": 0})
        p["count"] += 1
        p["mem"] += mem
        if before is not None:
            prev = before.get(pid)
            # a pid that wasn't there before started since, so all its time is new
            used[name] = used.get(name, 0) + (ticks - prev[1] if prev and ticks >= prev[1] else ticks)
    if before is not None and elapsed > 0:
        for name, p in programs.items():
            p["cpu"] = round(min(100.0, 100.0 * used.get(name, 0) / elapsed), 1)
    return list(programs.values())


def rank(programs, n=TOP):
    """The top n by CPU, then any of the top n by memory not already listed."""
    by_cpu = sorted(programs, key=lambda p: (p["cpu"] or 0, p["mem"]), reverse=True)[:n]
    by_mem = sorted(programs, key=lambda p: p["mem"], reverse=True)[:n]
    names = set(p["name"] for p in by_cpu)
    return by_cpu + [p for p in by_mem if p["name"] not in names]


_last = {"at": None, "total": None, "snap": None, "result": None}


def top():
    """{'processes': [...], 'count': processes running}, or None without /proc."""
    now = time.monotonic()
    last = _last
    if last["at"] is not None and now - last["at"] < _MIN_GAP:
        return last["result"]
    total = parse_cpu_times(_read_text("/proc/stat"))
    snap = snapshot()
    if snap is None:
        return None
    fresh = last["at"] is not None and now - last["at"] <= _MAX_GAP and total and last["total"]
    if fresh:
        programs = group(snap, last["snap"], total[0] - last["total"][0])
    else:
        programs = group(snap)
    result = {"processes": rank(programs), "count": len(snap)}
    last.update(at=now, total=total, snap=snap, result=result)
    return result


def _read_text(path):
    data = _read(path)
    return data.decode("ascii", "replace") if data is not None else None
