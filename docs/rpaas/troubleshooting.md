# RPaaS troubleshooting

| Problem | Fix |
|---|---|
| Import says invalid `id` | Lowercase letters, digits, dashes; not a reserved id |
| Import skips the app | It already exists — use `--replace` |
| Release refused: window already started | The window must start in the future in the release's timezone |
| **Raise RFC** disabled | Upload both DEV and QA evidence. Apps without a `prod` environment don't get an RFC |
| Approvers can't be chosen | Need two different active users, neither of them you |
| `/api/health/servicenow` 503 | ServiceNow mock not running: `npm run up` in RPaaS |
