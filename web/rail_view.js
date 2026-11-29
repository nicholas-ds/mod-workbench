// The mod rail on the home page: one item per mod with its activity, open board count and loop pill.

import { ActivityReader } from "./activity_reader.js";
import { DomBuilder } from "./dom_builder.js";
import { LoopPillView } from "./loop_pill.js";
import { WakeButton } from "./wake_button.js";

export class RailView {
  constructor(api, onSelect, onLoopRetried) {
    this._api = api;
    this._onSelect = onSelect;
    this._onLoopRetried = onLoopRetried;
    this._wakeButton = new WakeButton(api);
  }

  render(modRows, loops, selected) {
    const rail = DomBuilder.el("nav", "clay on-verdigris rail");
    const head = DomBuilder.el("div", "rail-head");
    head.appendChild(DomBuilder.el("b", "panel-title", "mods"));
    head.appendChild(this._wakeButton.build());
    rail.appendChild(head);
    for (const row of modRows) {
      rail.appendChild(this._item(row, loops[row.name] || [], selected));
    }
    return rail;
  }

  _item(row, loops, selected) {
    const item = DomBuilder.el("span");
    if (row.error) {
      item.textContent = row.repo;
      return item;
    }
    const activity = ActivityReader.read(row);
    item.appendChild(this._title(row.name, activity));
    item.appendChild(DomBuilder.el("em", "count", String(row.open_boards)));
    if (activity.task) item.appendChild(DomBuilder.el("small", "rail-task", activity.task));
    if (activity.fine) item.appendChild(DomBuilder.el("small", "rail-fine", activity.fine));
    const pill = LoopPillView.render(loops, new Date(), {
      api: this._api,
      modName: row.name,
      onRetried: this._onLoopRetried,
    });
    if (pill) item.appendChild(pill);
    item.classList.toggle("is-selected", row.name === selected);
    item.addEventListener("click", () => this._onSelect(row.name));
    return item;
  }

  _title(name, activity) {
    const title = DomBuilder.el("i", "rail-title");
    const dot = DomBuilder.el("i", activity.state === "idle" ? "rail-dot" : `rail-dot is-${activity.state}`);
    dot.title = activity.tooltip;
    title.appendChild(dot);
    title.appendChild(document.createTextNode(name));
    return title;
  }
}
