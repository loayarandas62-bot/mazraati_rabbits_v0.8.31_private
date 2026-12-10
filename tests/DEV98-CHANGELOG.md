# dev98 UI changes

- Weight entry: keep rabbit ID selector on the right, label the adjacent existing/new cage field as cage number, and label the numeric input as weight.
- Mother birth statistics: widen the from/to date controls on narrow screens.
- Finance and production rabbit forms: widen only the requested date, birth-date, and age-related entry areas; do not alter weight history fields.
- dev94 remains the untouched reference branch. This branch is a separate proposed update.

The Android APK is not considered ready until both matrix builds and all source tests pass.
- Loay branding: replace the prior generic rabbit artwork with the requested white side-profile rabbit over the Palestinian flag; keep the Android launcher artwork aligned with it and build from this branch's files.
- Near births / young kits: show original born count, remaining active count, and archived/exited count separately. Archiving a kit reduces the displayed remaining count without rewriting the historical number born.
- Add quick cage-number and white weight-entry fields to each active young rabbit card; cage changes are logged and weights are appended to the rabbit's dated weight history.
