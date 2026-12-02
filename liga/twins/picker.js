(() => {
  "use strict";
  const { t, esc } = window.FMFClient;
  const searchKey = (text) =>
    String(text ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .trim();
  const number = (value) =>
    value == null ? "—" : value.toLocaleString(window.IndiceI18n.locale);
  const paths = {
    search: "M15.7 15.7 21 21M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
    close: "m6 6 12 12M18 6 6 18",
    check: "m4 12 5 5L20 6",
    chevron: "m6 9 6 6 6-6",
    switch: "M4 7h15m-3-3 3 3-3 3M20 17H5m3-3-3 3 3 3",
  };
  const icon = (name) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  let dismiss = null;
  function open({
    trigger,
    players,
    selectedId,
    title,
    competition,
    roleName,
    onSelect,
  }) {
    dismiss?.(false);
    const selected = (player) => String(player.id) === String(selectedId);
    const roster = [...players]
      .sort((a, b) => Number(selected(b)) - Number(selected(a)))
      .map((p) => {
        const shirt = p.shirt ?? p.number;
        return {
          p,
          shirt,
          key: searchKey(
            [
              p.name,
              p.fullName,
              roleName(p.role),
              shirt == null ? "" : `#${shirt}`,
            ].join(" "),
          ),
        };
      });
    const dlg = document.createElement("dialog");
    const listId = "tw-picker-options";
    const searchId = "tw-picker-search";
    dlg.className = "tw-picker";
    dlg.id = "tw-player-picker";
    dlg.setAttribute("aria-labelledby", "tw-picker-title");
    dlg.innerHTML = `<div class="tw-picker-inner"><header><div><h2 id="tw-picker-title">${esc(title)}</h2><p>${esc(competition)}</p></div><button type="button" class="tw-picker-close" aria-label="${t("Cerrar", "Close")}">${icon("close")}</button></header>
      <div class="tw-picker-search">${icon("search")}<input id="${searchId}" type="text" role="combobox" aria-label="${t("Buscar por nombre, dorsal o posición", "Search by name, shirt number or position")}" aria-expanded="true" aria-autocomplete="list" aria-controls="${listId}" placeholder="${t("Buscar por nombre, dorsal o posición", "Search name, number or position")}" autocomplete="off" autocapitalize="none" spellcheck="false"></div>
      <ul id="${listId}" role="listbox" aria-label="${esc(title)}"></ul><div class="tw-picker-none" hidden>${t("No hay jugadores que coincidan.", "No matching players.")}</div>
      <div class="tw-picker-count" role="status" aria-live="polite" aria-atomic="true"></div></div>`;
    document.body.append(dlg);
    const input = dlg.querySelector("input"),
      list = dlg.querySelector("ul"),
      empty = dlg.querySelector(".tw-picker-none");
    let matches = [],
      active = -1;
    const viewport = window.visualViewport;
    function place() {
      const left = viewport?.offsetLeft || 0,
        top = viewport?.offsetTop || 0;
      const width = viewport?.width || window.innerWidth,
        height = viewport?.height || window.innerHeight;
      const compact = width <= 640,
        pad = compact ? 8 : 12;
      const panelWidth = Math.min(compact ? 480 : 365, width - 2 * pad);
      const rect = trigger.getBoundingClientRect();
      const above = rect.top - top - pad - 7,
        below = top + height - pad - rect.bottom - 7;
      const placeBelow = below >= 305 || below >= above;
      const bestSpace = placeBelow ? below : above;
      const anchored = !compact && bestSpace >= 225;
      const maxHeight = Math.min(
        compact ? 500 : 424,
        anchored ? bestSpace : height - pad * 2,
      );
      dlg.style.width = panelWidth + "px";
      dlg.style.maxHeight = Math.max(0, maxHeight) + "px";
      dlg.style.height =
        Math.max(
          0,
          Math.min(maxHeight, 141 + roster.length * (compact ? 47 : 44)),
        ) + "px";
      const panelHeight = dlg.getBoundingClientRect().height;
      const x = compact
        ? left + (width - panelWidth) / 2
        : Math.max(
            left + pad,
            Math.min(rect.right - panelWidth, left + width - pad - panelWidth),
          );
      const y = compact
        ? top + height - panelHeight - pad
        : anchored
          ? placeBelow
            ? rect.bottom + 7
            : rect.top - panelHeight - 7
          : top + (height - panelHeight) / 2;
      dlg.style.left = x + "px";
      dlg.style.top = Math.max(top + pad, y) + "px";
    }
    function highlight(index, scroll = false) {
      const previous = list.children[active];
      if (previous) previous.removeAttribute("data-active");
      active = matches.length
        ? Math.max(0, Math.min(matches.length - 1, index))
        : -1;
      const option = list.children[active];
      if (option) {
        option.dataset.active = "";
        input.setAttribute("aria-activedescendant", option.id);
        if (scroll) option.scrollIntoView({ block: "nearest" });
      } else input.removeAttribute("aria-activedescendant");
    }
    function render(firstOpen = false) {
      const query = searchKey(input.value),
        terms = query.split(/\s+/).filter(Boolean);
      matches = roster.filter((r) =>
        terms.every((term) =>
          /^[#]?\d+$/.test(term)
            ? String(r.shirt) === term.replace(/^#/, "")
            : r.key.includes(term),
        ),
      );
      active = -1;
      list.innerHTML = matches
        .map(({ p, shirt }, i) => {
          const selected = String(p.id) === String(selectedId);
          return `<li id="tw-picker-row-${i}" role="option" aria-selected="${selected}" data-option="${i}"><span class="tw-picker-number" aria-hidden="true">${esc(shirt ?? "—")}</span><span class="tw-picker-person"><strong>${esc(p.name)}</strong><span>${esc(roleName(p.role))}</span></span><small>${number(p.minutes)} min</small><span class="tw-picker-check">${selected ? icon("check") : ""}</span></li>`;
        })
        .join("");
      empty.hidden = matches.length > 0;
      list.hidden = !matches.length;
      dlg.querySelector(".tw-picker-count").textContent = t(
        `${matches.length} de ${roster.length} jugadores`,
        `${matches.length} of ${roster.length} players`,
      );
      const selected = firstOpen
        ? matches.findIndex((r) => String(r.p.id) === String(selectedId))
        : 0;
      highlight(Math.max(selected, 0), false);
      list.scrollTop = 0;
      if (firstOpen && selected >= 0)
        list.children[selected]?.scrollIntoView({ block: "nearest" });
      place();
    }
    function close(returnFocus = true) {
      if (dismiss !== close) return;
      dismiss = null;
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      if (dlg.open) dlg.close();
      dlg.remove();
      if (returnFocus && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    }
    function choose(index) {
      const row = matches[index];
      if (!row) return;
      close();
      onSelect(row.p.id);
    }
    dlg.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    dlg
      .querySelector(".tw-picker-close")
      .addEventListener("click", () => close());
    dlg.addEventListener("pointerdown", (event) => {
      if (event.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        close();
    });
    list.addEventListener("click", (event) => {
      const el = event.target.closest("[data-option]");
      if (el) choose(Number(el.dataset.option));
    });
    input.addEventListener("input", () => render());
    input.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        highlight(active + (event.key === "ArrowDown" ? 1 : -1), true);
      } else if (event.key === "Enter") {
        event.preventDefault();
        choose(active);
      } else if (
        (event.key === "Home" || event.key === "End") &&
        !input.value
      ) {
        event.preventDefault();
        highlight(event.key === "Home" ? 0 : matches.length - 1, true);
      }
    });
    dismiss = close;
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-controls", dlg.id);
    dlg.showModal();
    render(true);
    input.focus({ preventScroll: true });
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    window.addEventListener("resize", place);
  }
  window.FMFTwinPicker = { open, dismiss: () => dismiss?.(false), icon };
})();
