# Multi List Search Card

A small Home Assistant Lovelace card for searching across multiple `todo` list entities.

![Multi List Search Card screenshot](docs/screenshot.svg)

It shows a search box at the top and one section per configured list below it. When the search is empty, all items in every list are shown. Typing filters the items across all lists by a case-insensitive "contains" match.

This card is **read-only**. It loads items with Home Assistant's `todo/item/list` websocket API and never adds, updates, completes, or deletes list items.

## Features

- Search across multiple Home Assistant todo lists at once
- Search box at the top, lists shown below
- Empty search shows all items
- Case-insensitive contains matching
- `all` words mode (default): every typed word must appear in the item
- `any` words mode: an item matches if it contains any typed word
- Read-only: no mutations to your lists

## Installation (HACS)

1. In HACS, open **Frontend**.
2. Open the three-dot menu and choose **Custom repositories**.
3. Add `https://github.com/rmccarter721/lovelace-multi-list-search-card` as category **Dashboard**.
4. Install **Multi List Search Card**.
5. Reload your browser resources (HACS usually prompts for this).

If you manage resources manually, add:

```yaml
url: /hacsfiles/lovelace-multi-list-search-card/multi-list-search-card.js
type: module
```

## Manual installation

1. Copy `multi-list-search-card.js` to your Home Assistant config:
   `config/www/multi-list-search-card.js`
2. Add a Lovelace resource:
   - URL: `/local/multi-list-search-card.js?v=1`
   - Type: `JavaScript Module`
3. Refresh the browser.

## Usage

Add the card to a dashboard:

```yaml
type: custom:multi-list-search-card
title: Freezer search
match: all
entities:
  - entity: todo.kitchen_mccarter_family_1_garage_freezer
    name: Garage Freezer
  - entity: todo.kitchen_mccarter_family_2_indoor_freezer
    name: Indoor Freezer
```

## Options

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `type` | yes | - | Must be `custom:multi-list-search-card`. |
| `entities` | yes | - | List of todo entities to search. Each entry needs `entity`; `name` is optional. |
| `title` | no | `List search` | Card title. |
| `match` | no | `all` | `all` = item must contain every word. `any` = item must contain any word. |
| `placeholder` | no | `Search items...` | Search input placeholder text. |

### Match examples

With `match: all` (default):

- `chicken peas` matches `chicken with peas`
- `chicken peas` matches `peas with chicken and pork`
- `chicken peas` does **not** match `chicken pie`

With `match: any`:

- `chicken peas` matches `chicken pie`
- `chicken peas` matches `peas with beef`

## Notes

- The card is intended for Home Assistant `todo` entities.
- It shows active and completed items (completed items are shown struck through).
- The list refreshes when a configured todo entity's state changes in Home Assistant; reload the dashboard to force a refetch.

## Development

This is a plain vanilla JS web component (no build step). Edit `multi-list-search-card.js` and reload your Lovelace resource.

## License

MIT
