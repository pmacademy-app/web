# Outside uptime check

An outside service calls `GET https://prodily.app/api/health` and emails the owner when it fails. It is the only alarm that still works when the site or its scheduler is down: the panel and the daily summary both need them running.

What the address answers:

| Answer | Meaning |
| --- | --- |
| `200`, `"status":"ok"` | Site and database work, no scheduled job is late |
| `503`, `"database"` not `connected` | The database cannot be reached |
| `503`, `services.jobs.stale` not empty | The named scheduled jobs have stopped |
| No answer | The site is down |

## Set it up (owner, about 5 minutes)

1. Create a free account with an uptime monitor that checks HTTP status codes, for example UptimeRobot or Better Stack. Check that the free plan allows this use.
2. Add an HTTP(S) monitor for `https://prodily.app/api/health`, every 5 minutes.
3. Alert on any status other than 200, after 2 failed checks in a row.
4. Send alerts to your own email. Those come from the monitor, so they do not use our daily email allowance.

The address needs no key and shows no learner data. Do not check more often than every 5 minutes: each call reads the database.
