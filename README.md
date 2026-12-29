# medequip-offline

Medical equipment inventory and maintenance log for small hospitals and clinics. It runs in a browser, works without internet, and needs no server or account.

Languages: English, French, Italian.

**Status:** early version, not yet tried in a hospital. Feedback from technicians is very welcome.

## What it does

- Lists equipment with department, serial number, status and notes
- Shows what is not working, what is overdue for preventive maintenance and what is due within 30 days
- Records repairs, preventive work and inspections, with parts, cost and hours out of use
- Exports and imports CSV files and full backups
- Prints the list

## Use it

Download the folder and open `index.html`. To install it on a phone, serve the folder from any static website, open it once and choose "Add to Home screen". After that it opens offline.

To try it with sample data, open *Backup and data*, then import `examples/equipment.csv`, followed by `examples/worklog.csv`.

## Limits to know about

- Data stays in one browser on one device. There is no sync, no login and no encryption, and clearing the browser data deletes everything. **Save backups often.**
- To combine two devices, import the backup of one into the other. If both changed the same item, the imported one wins.
- Do not enter patient data. This is an inventory tool, not a medical device: it does not check that equipment is safe to use. Follow the manufacturer's instructions and local rules for maintenance intervals.

## Develop

Plain JavaScript, no dependencies, no build step. `core.js` holds the logic, `app.js` the interface, `i18n.js` the texts.

    node tests/core.test.js

Or open `tests/index.html`. See [CONTRIBUTING.md](CONTRIBUTING.md); a new language is a good first contribution.

[clineng-metrics](https://github.com/spiderino-dev/clineng-metrics) calculates MTBF, MTTR and availability from the exported CSV files.

## License

MIT
