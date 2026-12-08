from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.rules import (
    active_day_dates,
    course_complete,
    course_status,
    inactive_days,
    percent_complete,
    prerequisites_complete,
    recommend_next,
)


def test_course_complete_80_percent_boundary():
    assert course_complete(4, 5)
    assert course_complete(13, 16)
    assert course_complete(12, 16) is False


def test_inactive_days_3_vs_4():
    tz = ZoneInfo("Asia/Kolkata")
    now = datetime(2026, 10, 6, 12, tzinfo=tz)
    assert inactive_days(datetime(2026, 10, 3, 12, tzinfo=tz), now, now, tz) == 3
    assert inactive_days(datetime(2026, 10, 2, 12, tzinfo=tz), now, now, tz) == 4


def test_active_day_window_edges():
    tz = ZoneInfo("Asia/Kolkata")
    now = datetime(2026, 10, 6, 12, tzinfo=tz)
    events = [
        datetime(2026, 9, 30, 23, tzinfo=tz),
        datetime(2026, 10, 1, 12, tzinfo=tz),
        datetime(2026, 10, 6, 12, tzinfo=tz),
        datetime(2026, 10, 7, 12, tzinfo=tz),
    ]
    assert active_day_dates(events, now, tz) == ["2026-09-30", "2026-10-01", "2026-10-06"]


def test_timezone_date_boundary():
    tz = ZoneInfo("Asia/Kolkata")
    now = datetime(2026, 10, 6, 12, tzinfo=tz)
    late = datetime(2026, 10, 5, 20, 30, tzinfo=tz)
    assert inactive_days(late, now, now, tz) == 1


def test_course_status_3_vs_4():
    assert course_status(False, 3) == "on_track"
    assert course_status(False, 4) == "at_risk"
    assert course_status(True, 10) == "completed"


def test_percent_complete_is_display_only():
    assert percent_complete(12, 16) == 75
    assert percent_complete(13, 16) == 81


def test_direct_prerequisites():
    assert prerequisites_complete({"c1", "c2"}, {"c1", "c2"})
    assert not prerequisites_complete({"c1", "c2"}, {"c1"})


def test_recommendation_branches():
    titles = {"c1": "One", "c2": "Two"}
    common = {
        "unearned_goals": {"react"},
        "candidates": {"c1", "c2"},
        "course_goals": {"c1": {"react"}, "c2": {"react"}},
        "completions": {"c1": 0.5, "c2": 0.8},
        "course_titles": titles,
        "downstream_goals": {"c1": {"react"}, "c2": {"react"}},
    }
    assert recommend_next(
        enrolled_course_ids={"c1", "c2"},
        eligible_course_ids={"c1", "c2"},
        **common,
    )["action"] == "continue"
    assert recommend_next(
        enrolled_course_ids=set(),
        eligible_course_ids={"c1", "c2"},
        **common,
    )["action"] == "enroll"
    assert recommend_next(
        enrolled_course_ids=set(),
        eligible_course_ids=set(),
        **common,
    )["action"] == "none"
    assert recommend_next(
        unearned_goals=set(),
        candidates=set(),
        enrolled_course_ids=set(),
        eligible_course_ids=set(),
        course_goals={},
        completions={},
        course_titles={},
        downstream_goals={},
    )["reason"] == "All goals earned"
