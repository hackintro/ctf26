#!/usr/bin/env python3
"""Generate CTF analysis CSVs from public/data/score*.json.

Metrics produced:
  1. exploits_per_service_timeseries.csv  - successful captures per service, per 15-min window
  1b. exploits_per_service_cumulative.csv - running total of the same (nicer for "over the event")
  2. time_to_first_exploit.csv            - time from service introduction to first successful exploit
  2b. time_to_second_exploit.csv          - time from the 1st team's exploit to the 2nd team's exploit
  3. exploit_spread_between_teams.csv     - gap between consecutive teams getting their first exploit

Duration/minute columns are written as Google-Sheets formulas (cells starting with '=')
so editing the `intro_window` column recalculates the durations on import.

An "exploit thrown" == one successful flag capture: one attacker stealing from one
victim's instance of a service in a given window (failed attempts are not in the data).
"""
import csv
import glob
import json
import os

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "data")
OUT_DIR = os.path.dirname(__file__)
WINDOW_MIN = 15  # real-world minutes per scoring window

files = sorted(glob.glob(os.path.join(DATA_DIR, "score[0-9]*.json")))

teams = {}                       # team_id -> team name
services = set()                 # all service names
ts = {}                          # window -> {service -> successful-capture count}
first_team_window = {}           # service -> {attacker_id -> first window they landed an exploit}

for f in files:
    d = json.load(open(f, encoding="utf-8"))
    teams.update(d["teams"])
    w = d["stats"]["window"]
    ts.setdefault(w, {})
    for attacker, wins in d["status"].items():
        for _wk, svcs in wins.items():
            for sname, s in svcs.items():
                services.add(sname)
                hits = s.get("teams_hit") or []
                if hits:
                    ts[w][sname] = ts[w].get(sname, 0) + len(hits)
                    ft = first_team_window.setdefault(sname, {})
                    if attacker not in ft:
                        ft[attacker] = w

service_cols = sorted(services)
windows = sorted(ts.keys())


def team_name(tid):
    return teams.get(tid, tid)


# ---------------------------------------------------------------------------
# Metric 1: per-window time series of successful captures per service
# ---------------------------------------------------------------------------
with open(os.path.join(OUT_DIR, "exploits_per_service_timeseries.csv"), "w",
          newline="", encoding="utf-8-sig") as fh:
    wcsv = csv.writer(fh)
    wcsv.writerow(["window", "minute"] + service_cols + ["total"])
    for w in windows:
        counts = [ts[w].get(s, 0) for s in service_cols]
        wcsv.writerow([w, w * WINDOW_MIN] + counts + [sum(counts)])

# Metric 1b: cumulative version
with open(os.path.join(OUT_DIR, "exploits_per_service_cumulative.csv"), "w",
          newline="", encoding="utf-8-sig") as fh:
    wcsv = csv.writer(fh)
    wcsv.writerow(["window", "minute"] + service_cols + ["total"])
    running = {s: 0 for s in service_cols}
    for w in windows:
        for s in service_cols:
            running[s] += ts[w].get(s, 0)
        row = [running[s] for s in service_cols]
        wcsv.writerow([w, w * WINDOW_MIN] + row + [sum(row)])

# ---------------------------------------------------------------------------
# Metric 2: time from introduction to first exploit, per service
# Columns: service | intro_window(editable) | intro_minute | first_exploit_window
#          | first_exploit_minute | windows_to_first_exploit | minutes_to_first_exploit
# ---------------------------------------------------------------------------
first_any = {s: min(ft.values()) for s, ft in first_team_window.items()}
with open(os.path.join(OUT_DIR, "time_to_first_exploit.csv"), "w",
          newline="", encoding="utf-8-sig") as fh:
    wcsv = csv.writer(fh)
    wcsv.writerow(["service", "intro_window", "intro_minute",
                   "first_exploit_window", "first_exploit_minute",
                   "windows_to_first_exploit", "minutes_to_first_exploit"])
    # order services by when they were first cracked (most interesting first)
    # header is row 1, so data row for index i is i+2 (used by the formulas)
    for i, s in enumerate(sorted(first_any, key=lambda x: first_any[x])):
        r = i + 2  # spreadsheet row number
        wcsv.writerow([
            s,
            0,                                  # intro_window (edit me)
            f"=B{r}*{WINDOW_MIN}",              # intro_minute
            first_any[s],                       # first_exploit_window
            f"=D{r}*{WINDOW_MIN}",              # first_exploit_minute
            f"=D{r}-B{r}",                      # windows_to_first_exploit
            f"=(D{r}-B{r})*{WINDOW_MIN}",       # minutes_to_first_exploit
        ])

# ---------------------------------------------------------------------------
# Metric 2b: time from the FIRST team's exploit to the SECOND team's exploit, per service
# Columns: service | first_team | first_exploit_window | second_team
#          | second_exploit_window | windows_first_to_second | minutes_first_to_second
# ---------------------------------------------------------------------------
ranked = {
    s: sorted(ft.items(), key=lambda kv: (kv[1], int(kv[0])))
    for s, ft in first_team_window.items()
}
# only services that at least two teams ever exploited; sort by the first->second gap
second_rows = [s for s in ranked if len(ranked[s]) >= 2]
second_rows.sort(key=lambda s: (ranked[s][1][1] - ranked[s][0][1], ranked[s][0][1]))
with open(os.path.join(OUT_DIR, "time_to_second_exploit.csv"), "w",
          newline="", encoding="utf-8-sig") as fh:
    wcsv = csv.writer(fh)
    wcsv.writerow(["service", "first_team", "first_exploit_window",
                   "second_team", "second_exploit_window",
                   "windows_first_to_second", "minutes_first_to_second"])
    for i, s in enumerate(second_rows):
        r = i + 2  # spreadsheet row number (header is row 1)
        (t1, w1), (t2, w2) = ranked[s][0], ranked[s][1]
        wcsv.writerow([
            s,
            team_name(t1), w1,
            team_name(t2), w2,
            f"=E{r}-C{r}",                       # windows_first_to_second
            f"=F{r}*{WINDOW_MIN}",               # minutes_first_to_second
        ])

# ---------------------------------------------------------------------------
# Metric 3: gap between consecutive teams getting their first exploit, per service
# Columns: service | rank | team_id | team_name | first_exploit_window
#          | first_exploit_minute | intro_window(editable, rank 1) | gap_windows | gap_minutes
# rank-1 gap is measured from the (editable) introduction window; later ranks from the
# previous team's first exploit.
# ---------------------------------------------------------------------------
with open(os.path.join(OUT_DIR, "exploit_spread_between_teams.csv"), "w",
          newline="", encoding="utf-8-sig") as fh:
    wcsv = csv.writer(fh)
    wcsv.writerow(["service", "rank", "team_id", "team_name",
                   "first_exploit_window", "first_exploit_minute",
                   "intro_window", "gap_windows_from_prev", "gap_minutes_from_prev"])
    r = 1  # header row
    for s in sorted(first_team_window, key=lambda x: first_any[x]):
        ordered = sorted(first_team_window[s].items(), key=lambda kv: (kv[1], int(kv[0])))
        for rank, (tid, fw) in enumerate(ordered, start=1):
            r += 1
            if rank == 1:
                intro = 0
                gap_w = f"=E{r}-G{r}"          # since introduction
            else:
                intro = ""                       # not used for later ranks
                gap_w = f"=E{r}-E{r-1}"          # since previous team
            wcsv.writerow([
                s, rank, tid, team_name(tid),
                fw,
                f"=E{r}*{WINDOW_MIN}",           # first_exploit_minute
                intro,
                gap_w,                            # gap_windows_from_prev
                f"=H{r}*{WINDOW_MIN}",           # gap_minutes_from_prev
            ])

print("services:", service_cols)
print("windows:", len(windows), "(", windows[0], "..", windows[-1], ")")
print("first exploit window per service:")
for s in sorted(first_any, key=lambda x: first_any[x]):
    print(f"  {s:14s} window {first_any[s]:3d}  ({first_any[s]*WINDOW_MIN} min)  "
          f"teams that ever exploited it: {len(first_team_window[s])}")
print("wrote CSVs to", OUT_DIR)
