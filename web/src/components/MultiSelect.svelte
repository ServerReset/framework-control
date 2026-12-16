<script lang="ts">
  import { createEventDispatcher, tick } from "svelte";
  import { uid } from "../lib/utils";

  export let items: string[] = [];
  export let selected: string[] = [];
  export let label: string = "Select";
  // Unique prefix per component instance to avoid ID collisions across multiple MultiSelects
  const instanceId = uid();
  const buttonId = `ms-btn-${instanceId}`;
  const menuId = `ms-menu-${instanceId}`;

  const dispatch = createEventDispatcher<{ change: string[] }>();
  let isOpen = false;
  let rootEl: HTMLDivElement;
  let menuEl: HTMLElement;
  let alignEnd = true; // true → right aligned, false → left aligned

  function setSelected(item: string, checked: boolean) {
    const set = new Set(selected);
    if (checked) set.add(item);
    else set.delete(item);
    selected = Array.from(set);
    dispatch("change", selected);
  }

  // Reactive lookup for performant + reactive checkbox states
  let selectedSet: Set<string> = new Set(selected);
  $: selectedSet = new Set(selected);

  function onCheckboxChange(item: string, event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    setSelected(item, !!target?.checked);
  }

  function onRowClick(item: string, event: MouseEvent) {
    if ((event.target as HTMLElement).closest("md-gb-checkbox")) return;
    // Keep the whole row clickable: the custom element does not get native
    // label activation, so toggle it here instead.
    event.preventDefault();
    setSelected(item, !selectedSet.has(item));
  }

  async function onButtonClick() {
    isOpen = !isOpen;
    if (isOpen) {
      await tick();
      menuEl?.showPopover?.();
      realignDropdown();
    } else {
      menuEl?.hidePopover?.();
    }
  }

  function onWindowClick(e: MouseEvent) {
    const path = (e.composedPath && e.composedPath()) || [];
    if (!path.includes(rootEl)) {
      isOpen = false;
      menuEl?.hidePopover?.();
    }
  }

  function realignDropdown() {
    try {
      if (!rootEl || !menuEl) return;
      const trigger = rootEl.getBoundingClientRect();
      const menuWidth = menuEl.offsetWidth || 0;
      const vw = Math.max(
        document.documentElement.clientWidth,
        window.innerWidth || 0
      );

      // Predict edges for both alignments
      const leftAlign = { left: trigger.left, right: trigger.left + menuWidth };
      const rightAlign = {
        left: trigger.right - menuWidth,
        right: trigger.right,
      };

      // Choose alignment that keeps the menu fully within viewport if possible
      const leftFits = leftAlign.left >= 0 && leftAlign.right <= vw;
      const rightFits = rightAlign.left >= 0 && rightAlign.right <= vw;

      if (rightFits) {
        alignEnd = true;
      } else if (leftFits) {
        alignEnd = false;
      }
    } catch {}
  }

  function selectAll(event?: Event) {
    event?.stopPropagation?.();
    selected = Array.from(new Set(items));
    dispatch("change", selected);
  }

  function clearAll(event?: Event) {
    event?.stopPropagation?.();
    selected = [];
    dispatch("change", selected);
  }
</script>

<svelte:window
  on:click={onWindowClick}
  on:keydown={(e) => {
    if (e.key === "Escape" && isOpen) {
      isOpen = false;
      menuEl?.hidePopover?.();
    }
  }}
  on:resize={() => isOpen && realignDropdown()}
/>

<div class="relative" bind:this={rootEl}>
  <button
    class="btn btn-xs btn-ghost gap-1"
    style={`anchor-name: --ms-anchor-${instanceId}`}
    aria-haspopup="listbox"
    aria-expanded={isOpen}
    aria-controls={menuId}
    id={buttonId}
    type="button"
    on:click={onButtonClick}
  >
    {#if selected.length === 0}
      {label}: None
    {:else if selected.length <= 2}
      {label}:
      {#each selected as s}
        <span class="badge badge-sm bg-primary text-primary-content text-xs"
          >{s}</span
        >
      {/each}
    {:else}
      {label}: {selected.length} selected
    {/if}
    <svg class="w-3 h-3 opacity-70" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M5.5 7.5 10 12l4.5-4.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      />
    </svg>
  </button>

  <md-gb-menu
    popover="manual"
    class="w-64 max-h-60 overflow-y-auto overflow-x-hidden"
    role="listbox"
    aria-multiselectable="true"
    aria-labelledby={buttonId}
    id={menuId}
    bind:this={menuEl}
    aria-hidden={!isOpen}
    inert={!isOpen ? true : undefined}
    tabindex="-1"
    style={`position-anchor: --ms-anchor-${instanceId}; position-area: block-start ${alignEnd ? "span-inline-end" : "span-inline-start"}; position-try-fallbacks: flip-inline, flip-block;`}
  >
    <div
      class="flex items-center justify-between gap-2 sticky top-0 md-surface-high z-10 px-2 pt-2 pb-2 border-b surface-border"
    >
      <button
        type="button"
        class="btn btn-xs"
        on:click|stopPropagation={selectAll}>Select all</button
      >
      <button
        type="button"
        class="btn btn-xs btn-ghost"
        on:click|stopPropagation={clearAll}>Clear</button
      >
    </div>
    {#each items as it (it)}
      <md-gb-menu-item>
        <label
          class="label cursor-pointer items-center justify-between gap-2 w-full"
          on:click={(e) => onRowClick(it, e)}
        >
          <span class="inline-flex items-center gap-2 min-w-0">
            <md-gb-checkbox
              checked={selectedSet.has(it)}
              on:change={(e) => onCheckboxChange(it, e)}
            ></md-gb-checkbox>
            <span class="text-xs truncate" title={it}>{it}</span>
          </span>
          <span class="ml-2 text-xs whitespace-nowrap">
            <slot name="itemRight" item={it} isSelected={selectedSet.has(it)} />
          </span>
        </label>
      </md-gb-menu-item>
    {/each}
  </md-gb-menu>
</div>
