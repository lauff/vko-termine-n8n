# Changelog

## 0.2.0

- New node "VKO Termine Trigger": starts workflows on changes of events,
  event reports, organizers and venues through the app's webhooks (needs
  VKO Termine with `/api/v1/webhooks`). Registers and removes its webhook
  on activation and deactivation, checks the signature of every call, and
  can ignore changes made through the API.

## 0.1.1

- Publish as a public package (`publishConfig.access`), so npm accepts
  the provenance statement. 0.1.0 was tagged but never published.

## 0.1.0

- First version: node "VKO Termine" with the resources Event (create, delete,
  get, get many, update), Organizer (create, delete, get, get many, update),
  Venue (create, delete, get, get many, update) and Event Report (get, get
  many), and the credential "VKO Termine API" (base URL and API key).
