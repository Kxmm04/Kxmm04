"""Render the contribution calendar's totals and longest streak as an SVG."""

import json
import os
import sys
from datetime import date, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

QUERY = """
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}
"""


def fetch_calendar(login):
    request = Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"login": login}}).encode(),
        headers={
            "Authorization": "Bearer " + os.environ["GITHUB_TOKEN"],
            "Content-Type": "application/json",
        },
    )
    with urlopen(request, timeout=20) as response:
        result = json.load(response)
    if result.get("errors") or not (result.get("data") or {}).get("user"):
        raise RuntimeError("GitHub did not return a contribution calendar")
    return result["data"]["user"]["contributionsCollection"]["contributionCalendar"]


def summarize(calendar):
    active_days = sorted({
        date.fromisoformat(day["date"])
        for week in calendar["weeks"]
        for day in week["contributionDays"]
        if day["contributionCount"] > 0
    })
    longest = streak = 0
    previous = None
    for day in active_days:
        consecutive = previous is not None and day - previous == timedelta(days=1)
        streak = streak + 1 if consecutive else 1
        longest = max(longest, streak)
        previous = day
    return calendar["totalContributions"], len(active_days), longest


def render_svg(total, active, longest):
    metrics = (
        ("Contributions", f"{total:,}", "#85e6ff"),
        ("Active Days", f"{active:,}", "#a0b7ff"),
        ("Longest Streak", f"{longest:,} d", "#c7b4ff"),
    )
    cards = []
    for index, (label, value, accent) in enumerate(metrics):
        x = 1 + index * 256
        cards.append(f"""
  <g transform="translate({x} 1)">
    <rect x="0" y="0" width="244" height="91" rx="12" fill="#171e2d" stroke="#566483"/>
    <path d="M16 17h23" stroke="{accent}" stroke-linecap="round" stroke-width="2"/>
    <text x="16" y="42" font-size="17" font-weight="600" fill="#d0d8ee">{label}</text>
    <text x="16" y="75" font-size="31" font-weight="700" fill="{accent}">{value}</text>
  </g>""")
    description = f"{total:,} contributions, {active:,} active days, longest streak {longest:,} days."
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="758" height="94" viewBox="0 0 758 94" role="img">
  <title>GitHub contribution stats</title>
  <desc>{description}</desc>
  <g font-family="system-ui,sans-serif">{"".join(cards)}
  </g>
</svg>
'''


if __name__ == "__main__":
    login, output_path = sys.argv[1:]
    stats = summarize(fetch_calendar(login))
    Path(output_path).write_text(render_svg(*stats), encoding="utf-8")
