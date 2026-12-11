class MultiListSearchCard extends HTMLElement {
  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._initialized) {
      this._initialized = true;
      this._load();
      return;
    }
    // Reload when a configured todo entity's item-count state changes.
    if (old && this._config) {
      const changed = (this._config.entities || []).some((e) => {
        const a = old.states[e.entity];
        const b = hass.states[e.entity];
        return (a ? a.state : undefined) !== (b ? b.state : undefined);
      });
      if (changed) this._load();
    }
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.entities) || config.entities.length === 0) {
      throw new Error("multi-list-search-card: `entities` (list of {entity, name}) is required");
    }
    const match = (config.match || "all").toLowerCase();
    if (match !== "all" && match !== "any") {
      throw new Error("multi-list-search-card: `match` must be \"all\" or \"any\"");
    }
    this._config = { ...config, match };
    this._itemsByEntity = {};
    this._filter = "";
    this._loading = true;
    this._error = null;
    this._initialized = false;
    this._hasLoaded = false;
    this._render();
  }

  getCardSize() {
    return 6;
  }

  connectedCallback() {
    if (this._config) this._render();
  }

  async _load() {
    if (!this._hass || !this._config) return;
    const initial = !this._hasLoaded;
    if (initial) {
      this._loading = true;
      this._error = null;
      this._render();
    }
    try {
      const entries = await Promise.all(
        this._config.entities.map(async (entry) => {
          const res = await this._hass.connection.sendMessagePromise({
            type: "todo/item/list",
            entity_id: entry.entity,
          });
          const items = (res && res.items ? res.items : [])
            .map((it) => ({
              uid: it.uid,
              summary: it.summary || "",
              status: it.status || "needs_action",
            }))
            .sort((a, b) => a.summary.localeCompare(b.summary, undefined, { sensitivity: "base" }));
          return [entry.entity, items];
        })
      );
      this._itemsByEntity = Object.fromEntries(entries);
      this._error = null;
      this._hasLoaded = true;
    } catch (err) {
      console.error("multi-list-search-card: failed to load items", err);
      if (!this._hasLoaded) {
        this._error = "Could not load list items. Check that Home Assistant is running and the entities exist.";
        this._itemsByEntity = {};
      }
      // On refresh failures keep showing the last good list.
    }
    this._loading = false;
    this._render();
  }

  _matches(summary) {
    const words = this._filter
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (words.length === 0) return true;
    const hay = (summary || "").toLowerCase();
    return this._config.match === "any"
      ? words.some((w) => hay.includes(w))
      : words.every((w) => hay.includes(w));
  }

  _onInput(e) {
    this._filter = e.target.value || "";
    this._renderListsOnly();
  }

  _render() {
    if (!this._config) return;
    const title = this._config.title || "List search";
    const placeholder = this._config.placeholder || "Search items...";
    const filter = this._escapeAttr(this._filter);
    const hint = this._config.match === "any"
      ? "Shows items containing any word you type."
      : "Shows items containing every word you type.";
    this.innerHTML = `
      <ha-card>
        <style>
          .mls { padding: 16px; }
          .mls-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
          .mls-title { font-size: 1.25rem; font-weight: 500; color: var(--primary-text-color); margin: 0; }
          .mls-sub { font-size: 0.85rem; color: var(--secondary-text-color); margin: 4px 0 0 0; }
          .mls-search { width: 100%; box-sizing: border-box; padding: 12px 14px; font-size: 1rem; border: 1px solid var(--divider-color, #ccc); border-radius: 8px; background: var(--card-background-color, #fff); color: var(--primary-text-color); outline: none; }
          .mls-search:focus { border-color: var(--primary-color); box-shadow: 0 0 0 1px var(--primary-color); }
          .mls-search-wrap { margin-bottom: 16px; }
          .mls-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; align-items: start; }
          .mls-list { background: var(--secondary-background-color, rgba(0,0,0,0.03)); border-radius: 10px; padding: 12px 14px; min-width: 0; }
          .mls-list-title { font-size: 1rem; font-weight: 600; color: var(--primary-text-color); margin: 0 0 4px 0; display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
          .mls-count { font-size: 0.8rem; font-weight: 400; color: var(--secondary-text-color); white-space: nowrap; }
          .mls-items { list-style: none; padding: 0; margin: 8px 0 0 0; }
          .mls-item { padding: 8px 0; border-bottom: 1px solid var(--divider-color, rgba(0,0,0,0.08)); color: var(--primary-text-color); font-size: 0.95rem; line-height: 1.35; word-break: break-word; }
          .mls-item:last-child { border-bottom: none; padding-bottom: 0; }
          .mls-item:first-of-type { padding-top: 0; }
          .mls-item.completed { color: var(--secondary-text-color); text-decoration: line-through; }
          .mls-empty { color: var(--secondary-text-color); font-size: 0.9rem; padding: 10px 0 2px 0; font-style: italic; }
          .mls-status { color: var(--secondary-text-color); font-size: 0.9rem; padding: 8px 0; }
          .mls-error { color: var(--error-color, #c62828); font-size: 0.9rem; padding: 8px 0; }
          .mls-meta { font-size: 0.8rem; color: var(--secondary-text-color); margin-top: 12px; }
        </style>
        <div class="mls">
          <div class="mls-header">
            <div>
              <h2 class="mls-title">${this._escape(title)}</h2>
              <p class="mls-sub">${this._escape(hint)}</p>
            </div>
          </div>
          <div class="mls-search-wrap">
            <input class="mls-search" id="mls-search" type="search" placeholder="${this._escapeAttr(placeholder)}" value="${filter}" autocomplete="off" spellcheck="false" />
          </div>
          <div id="mls-body">
            ${this._renderBody()}
          </div>
          <div class="mls-meta">Read-only. Items are loaded from Home Assistant todo lists and are never modified by this card.</div>
        </div>
      </ha-card>
    `;

    const input = this.querySelector("#mls-search");
    if (input) {
      input.addEventListener("input", (e) => this._onInput(e));
    }
  }

  _renderBody() {
    if (this._loading) {
      return `<div class="mls-status">Loading items…</div>`;
    }
    if (this._error) {
      return `<div class="mls-error">${this._escape(this._error)}</div>`;
    }
    return this._renderLists();
  }

  _renderLists() {
    const entries = this._config.entities || [];
    return `
      <div class="mls-grid">
        ${entries.map((entry) => this._renderList(entry)).join("")}
      </div>
    `;
  }

  _renderList(entry) {
    const items = this._itemsByEntity[entry.entity] || [];
    const filtered = items.filter((it) => this._matches(it.summary));
    const total = items.length;
    const countLabel = this._filter.trim()
      ? `${filtered.length} of ${total}`
      : `${total} item${total === 1 ? "" : "s"}`;
    const name = entry.name || entry.entity;
    const emptyLabel = this._filter.trim() ? "No matching items." : "No items.";

    return `
      <div class="mls-list">
        <div class="mls-list-title">
          <span>${this._escape(name)}</span>
          <span class="mls-count">${this._escape(countLabel)}</span>
        </div>
        ${filtered.length === 0
          ? `<div class="mls-empty">${this._escape(emptyLabel)}</div>`
          : `<ul class="mls-items">
              ${filtered.map((it) => `
                <li class="mls-item ${it.status === "completed" ? "completed" : ""}">${this._escape(it.summary)}</li>
              `).join("")}
            </ul>`
        }
      </div>
    `;
  }

  _renderListsOnly() {
    const body = this.querySelector("#mls-body");
    if (!body) {
      this._render();
      return;
    }
    body.innerHTML = this._renderBody();
  }

  _escape(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  _escapeAttr(value) {
    return this._escape(value).replace(/`/g, "&#96;");
  }
}

if (!customElements.get("multi-list-search-card")) {
  customElements.define("multi-list-search-card", MultiListSearchCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "multi-list-search-card")) {
  window.customCards.push({
    type: "multi-list-search-card",
    name: "Multi List Search Card",
    description: "Read-only search across multiple Home Assistant todo list entities.",
    documentationURL: "https://github.com/rmccarter721/lovelace-multi-list-search-card",
  });
}
