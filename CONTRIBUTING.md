# Contributing

Useful things: reports from people who maintain equipment, translations, bug fixes, accessibility.

- **Bug:** open an issue with the steps, what you expected and your browser. Never attach real hospital or patient data.
- **Language:** copy a block in `i18n.js`, translate the values and keep the keys. Say whether you are a fluent speaker.
- **Code:** no dependencies and no network calls, so that it keeps working offline. Add a check in `tests/core.test.js` for changes to `core.js`, and raise the version in `sw.js` when an app file changes.
