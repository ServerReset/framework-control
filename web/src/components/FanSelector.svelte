<script lang="ts">
    import { createEventDispatcher, tick } from "svelte";
    import Icon from "@iconify/svelte";
    import { uid } from "../lib/utils";

    export let activeFan: "all" | number = "all";
    export let fanLabels: string[] = [];
    export let overrideFans: Set<number> = new Set();

    const dispatch = createEventDispatcher<{
        select: "all" | number;
        clear: number;
    }>();

    const instanceId = uid();
    const buttonId = `fan-sel-btn-${instanceId}`;
    const menuId = `fan-sel-menu-${instanceId}`;
    const anchorName = `--fan-scope-${instanceId}`;

    let isOpen = false;
    let rootEl: HTMLDivElement;
    let buttonEl: HTMLElement;
    let menuEl: HTMLElement;

    $: currentLabel =
        activeFan === "all"
            ? "All fans"
            : (fanLabels[activeFan] ?? `Fan ${activeFan + 1}`);
    $: customized = activeFan !== "all" && overrideFans.has(activeFan);

    function close() {
        isOpen = false;
        menuEl?.hidePopover?.();
    }

    async function toggle() {
        isOpen = !isOpen;
        if (!isOpen) {
            menuEl?.hidePopover?.();
            return;
        }
        await tick();
        menuEl?.showPopover?.();
        const checked = menuEl?.querySelector<HTMLElement>(
            '[aria-checked="true"]',
        );
        (checked ?? menuButtons()[0])?.focus();
    }

    function choose(target: "all" | number) {
        close();
        dispatch("select", target);
        buttonEl?.focus();
    }

    function menuButtons(): HTMLElement[] {
        if (!menuEl) return [];
        return Array.from(menuEl.querySelectorAll<HTMLElement>("md-gb-menu-item"));
    }

    function moveFocus(delta: number) {
        const buttons = menuButtons();
        if (buttons.length === 0) return;
        const i = buttons.findIndex((b) => b === document.activeElement);
        const next =
            i === -1
                ? delta > 0
                    ? 0
                    : buttons.length - 1
                : (i + delta + buttons.length) % buttons.length;
        buttons[next].focus();
    }

    function onWindowClick(e: MouseEvent) {
        if (isOpen && rootEl && !e.composedPath().includes(rootEl)) close();
    }

    function onWindowKeydown(e: KeyboardEvent) {
        if (!isOpen) return;
        if (e.key === "Escape") {
            e.preventDefault();
            close();
            buttonEl?.focus();
            return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            moveFocus(e.key === "ArrowDown" ? 1 : -1);
        }
    }
</script>

<svelte:window on:click={onWindowClick} on:keydown={onWindowKeydown} />

<div class="relative shrink-0" class:z-50={isOpen} bind:this={rootEl}>
    <md-gb-button
        bind:this={buttonEl}
        color="text"
        size="xs"
        class="gap-1"
        style={`anchor-name: ${anchorName}`}
        id={buttonId}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label="Fan scope: {currentLabel}{customized ? ', custom' : ''}"
        on:click={toggle}
    >
        <Icon icon="mdi:fan" class="text-sm shrink-0" aria-hidden="true" />
        <span class="truncate max-w-[6.5rem]">{currentLabel}</span>
        {#if customized}
            <span
                class="inline-block w-1.5 h-1.5 rounded-full bg-primary shrink-0"
                aria-hidden="true"
            ></span>
        {/if}
        <svg
            class="w-3 h-3 opacity-70 shrink-0"
            viewBox="0 0 20 20"
            aria-hidden="true"
        >
            <path
                d="M5.5 7.5 10 12l4.5-4.5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
            />
        </svg>
    </md-gb-button>

    {#if isOpen}
        <md-gb-menu
            popover="manual"
            bind:this={menuEl}
            class="w-max min-w-full"
            role="menu"
            aria-labelledby={buttonId}
            id={menuId}
            style={`position-anchor: ${anchorName}; position-area: block-end span-inline-start; position-try-fallbacks: flip-block, flip-inline;`}
        >
            <md-gb-menu-item
                role="menuitemradio"
                aria-checked={activeFan === "all"}
                class={activeFan === "all" ? "bg-base-200" : ""}
                on:click={() => choose("all")}
            >
                All fans
            </md-gb-menu-item>
            {#each fanLabels as label, i (i)}
                <md-gb-menu-item
                    role="menuitemradio"
                    aria-checked={activeFan === i}
                    class={activeFan === i ? "bg-base-200" : ""}
                    on:click={() => choose(i)}
                >
                    <span class="flex-1 whitespace-nowrap text-left">{label}</span>
                    {#if overrideFans.has(i)}
                        <span class="inline-flex items-center gap-0.5 shrink-0">
                            <md-gb-icon-button
                                color="standard"
                                size="xs"
                                aria-label="Follow all fans for {label}"
                                title="Follow all fans"
                                on:click|stopPropagation={() =>
                                    dispatch("clear", i)}
                            >
                                <Icon
                                    icon="mdi:backup-restore"
                                    class="w-4 h-4 opacity-80"
                                    aria-hidden="true"
                                />
                            </md-gb-icon-button>
                            <span
                                class="inline-block w-1.5 h-1.5 rounded-full bg-primary"
                                title="Custom"
                                aria-hidden="true"
                            ></span>
                        </span>
                    {/if}
                </md-gb-menu-item>
            {/each}
        </md-gb-menu>
    {/if}
</div>
