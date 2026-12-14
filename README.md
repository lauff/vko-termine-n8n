# n8n-nodes-vko-termine

An [n8n](https://n8n.io/) community node for **VKO Termine**, the event
calendar of the organizers (*Veranstalter*) in Oftersheim
([app repository](https://github.com/lauff/vko-termine)). It reads and
changes events, organizers and venues and reads visitor event reports through
the app's REST API (`/api/v1`).

[Installation](#installation) ·
[Credentials](#credentials) ·
[Operations](#operations) ·
[Usage notes](#usage-notes) ·
[Development](#development) ·
[Compatibility](#compatibility)

## Installation

In n8n, open **Settings → Community Nodes → Install** and enter
`n8n-nodes-vko-termine`, or follow the
[community node installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

Without npm, build the package (`npm ci && npm run build`) and install the
folder into n8n's custom nodes directory (`~/.n8n/custom`), for example with
`npm install /path/to/vko-termine-n8n` there, then restart n8n.

## Credentials

Create a credential of type **VKO Termine API**:

| Field | Value |
| --- | --- |
| Base URL | Address of the app, default `https://termine.vkoftersheim.de` (no `/api/v1`) |
| API Key | A key starting with `vko_` |

An administrator of VKO Termine creates API keys under **Verwaltung →
API-Schlüssel**, with the scope *Lesen* (read) or *Lesen und Schreiben*
(read and write) and a lifetime of one day to one year. The key is shown only
once. A read key can use all "Get" operations; create, update and delete need
a read-and-write key (otherwise the API answers 403). Changes made with a key
are recorded in the app's audit log as `api:<key name>`.

The credential test calls `GET /api/v1/venues`.

## Operations

| Resource | Operations |
| --- | --- |
| Event (*Termin*) | Create, Delete, Get, Get Many, Update |
| Organizer (*Veranstalter*) | Create, Delete, Get, Get Many, Update |
| Venue (*Ort*) | Create, Delete, Get, Get Many, Update |
| Event Report (*Terminmeldung*) | Get, Get Many (read only) |

- **Event → Get Many** returns one item per event that touches the period
  *From*–*To* (default: today until one year later, at most about three
  years), optionally filtered by organizer (also as co-organizer or
  participant), venue, status and type. It includes drafts and internal
  events.
- **Event → Create** needs organizer, title, start, size and either a
  predefined venue or a free-text venue. Optional: end, description, link,
  status (default final), type (default public) and further organizers
  (co-organizers and participants).
- **Event → Update** sends only the fields you add (PATCH). *No End Time*
  removes the end. Choosing a predefined venue replaces a free-text venue and
  vice versa. *Further Organizers* replaces the whole list.
- **Organizer → Create/Update** handle short name, name and *Active*. Email
  addresses of organizers are managed in the app only. Organizers with events
  cannot be deleted; deactivate them instead.
- **Venue → Delete** works only while no event uses the venue.
- **Get Many** operations have *Return All* and *Limit*. The API returns
  complete lists; the node cuts them to the limit.
- **Delete** outputs `{ "deleted": true, "id": … }`.

Organizer and venue fields offer dropdowns loaded from the API; you can also
set an ID with an expression.

## Usage notes

**Times.** The API returns times in UTC (ISO 8601). Date fields in the node
that have no offset (such as values from the date picker) are read in the
workflow's time zone (*Workflow settings → Timezone*; for Oftersheim
`Europe/Berlin`). Values with an offset (`2027-06-12T19:30:00+02:00`),
JavaScript dates and Luxon `DateTime` objects from expressions keep their
instant. An event without an end has `endsAt: null`.

**Conflicts.** When an event lies on the same day as events of other
organizers, the API does not save it and answers 409 with the list of those
events. The node then fails with the app's message and the list in the error
details. Turn on **Confirm Conflicts** to save anyway, like confirming the
warning in the app; the affected organizers are then notified by email as
usual. Use *Settings → On Error → Continue* if a workflow should go on with
the remaining items.

**Errors.** The API's messages are German and are shown as they are; invalid
fields are listed in the error details.

**What the API does not expose:** email addresses of organizers and
reporters, the audit log, calendar keys and the API keys themselves.

## Development

Requirements: Node.js 22 or later, npm.

```bash
npm ci
npm run lint        # n8n-node lint (n8n's community node rules)
npm run typecheck   # tsc --noEmit
npm test            # builds, then runs test/*.test.js with node --test
npm run dev         # n8n with this node and hot reload (needs Docker or Podman)
```

The package was created with n8n's official starter (`npm create
@n8n/node`, programmatic template) and uses its CLI `@n8n/node-cli` for
building, linting, dev mode and releases. Tests use Node's built-in test
runner and a fake n8n execution context, no extra libraries; they never call
the real API.

Layout:

```
credentials/VkoTermineApi.credentials.ts   base URL + API key (Bearer)
nodes/VkoTermine/VkoTermine.node.ts        node description and execute()
nodes/VkoTermine/operations.ts             request per resource/operation
nodes/VkoTermine/descriptions/             UI parameters per resource
nodes/VkoTermine/shared/                   bodies, time zones, errors, HTTP
nodes/VkoTermine/methods/loadOptions.ts    organizer and venue dropdowns
icons/                                     node and credential icons
test/                                      node:test tests against dist/
```

Releases: `npm run release` (lint, build, version bump, changelog, tag);
`.github/workflows/publish.yml` publishes tagged versions to npm with
provenance, as n8n requires for community nodes. It authenticates through
npm Trusted Publishing (OIDC) with this repository and `publish.yml`; no npm
token is stored in the repository.

## Compatibility

Built and tested with `@n8n/node-cli` 1.5.6 and `n8n-workflow` 3.5.3. Needs
VKO Termine with the REST API (`/api/v1`, app PR 50 or later).

## License

[MIT](LICENSE.md)
