from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from .config import Settings


def now(settings: Settings) -> datetime:
    timezone = ZoneInfo(settings.app_timezone)
    if settings.as_of_date:
        as_of = date.fromisoformat(settings.as_of_date)
        return datetime.combine(as_of, time(hour=12), tzinfo=timezone)
    return datetime.now(tz=timezone)
