<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import Icon from "@iconify/svelte";
    import { measureSize, type MeasuredSize } from "../lib/measureSize";

    // Minimal composite slider with header, optional icon, value display,
    // and optional Enabled toggle.
    export let label: string;
    export let icon: string | null = null;
    export let unit: string = "";
    export let min: number = 0;
    export let max: number = 100;
    export let step: number = 1;
    export let value: number | string;
    export let hasEnabled: boolean = false;
    export let enabled: boolean = true;
    export let disabled: boolean = false;
    export let variant: "range" | "select" = "range";
    export let options: string[] = [];
    // Highlight and clamp above this cap when provided
    export let capMax: number | null = null;
    export let allowPassingCapMax: boolean = false;
    // Highlight and clamp below this cap when provided
    export let capMin: number | null = null;
    export let allowPassingCapMin: boolean = false;

    // Compact card is ~5rem; require a real leftover slab before the large readout.
    const FILL_READOUT_MIN_HEIGHT = 200;
    const FILL_READOUT_LARGE_HEIGHT = 280;

    const dispatch = createEventDispatcher<{
        input: { value: number | string; enabled: boolean };
        change: { value: number | string; enabled: boolean };
    }>();

    let cardSize: MeasuredSize = { width: 0, height: 0 };

    // md-gb-switch is a form-associated custom element with a `selected` property.
    type M3Switch = HTMLElement & { selected: boolean };
    let switchEl: M3Switch | null = null;
    $: if (switchEl && switchEl.selected !== enabled) switchEl.selected = enabled;

    function clamp(n: number, lo: number, hi: number) {
        return Math.max(lo, Math.min(hi, n));
    }

    $: if (
        variant === "range" &&
        allowPassingCapMax === false &&
        capMax != null
    ) {
        const current = Number(value);
        const clamped = clamp(current, min, capMax);
        if (clamped !== current) {
            value = clamped;
        }
    }

    $: if (
        variant === "range" &&
        allowPassingCapMin === false &&
        capMin != null
    ) {
        const current = Number(value);
        const clamped = clamp(current, capMin, max);
        if (clamped !== current) {
            value = clamped;
        }
    }

    $: capLeftPct =
        variant === "range" && capMax != null
            ? ((clamp(capMax, min, max) - min) / (max - min)) * 100
            : null;

    $: capMinPct =
        variant === "range" && capMin != null
            ? ((clamp(capMin, min, max) - min) / (max - min)) * 100
            : null;

    $: displayValue = Math.round(Number(value) * 100) / 100;
    $: showFillReadout =
        variant === "range" && cardSize.height >= FILL_READOUT_MIN_HEIGHT;
    $: fillValueClass =
        cardSize.height >= FILL_READOUT_LARGE_HEIGHT
            ? "tabular-nums font-medium tracking-tight text-5xl leading-none"
            : "tabular-nums font-medium tracking-tight text-4xl leading-none";

    function handleInput(e: Event) {
        const v = Number((e.currentTarget as HTMLInputElement).value);
        if (capMin != null && v < capMin && !allowPassingCapMin) {
            value = capMin;
        } else if (capMax != null && v > capMax && !allowPassingCapMax) {
            value = capMax;
        } else {
            value = v;
        }
        dispatch("input", { value, enabled });
    }

    function handleChange(e: Event) {
        const v = Number((e.currentTarget as HTMLInputElement).value);
        if (capMin != null && v < capMin && !allowPassingCapMin) {
            value = capMin;
        } else if (capMax != null && v > capMax && !allowPassingCapMax) {
            value = capMax;
        } else {
            value = v;
        }
        dispatch("change", { value, enabled });
    }

    function handleSelectChange(e: Event) {
        value = (e.currentTarget as HTMLSelectElement).value;
        dispatch("change", { value, enabled });
    }

    function handleToggle(e: Event) {
        enabled = (e.currentTarget as M3Switch).selected;
        dispatch("change", { value, enabled });
    }

    function onCardSize(size: MeasuredSize) {
        cardSize = size;
    }
</script>

<div
    class="ui-control-card flex flex-col rounded-[1.25rem] bg-base-200 min-w-0 h-full min-h-0 gap-2 py-2.5 px-3.5 border surface-border transition-shadow hover:shadow-sm"
    use:measureSize={{ onChange: onCardSize }}
>
    <div class="flex items-center justify-between gap-2 shrink-0">
        <div
            class="flex items-center gap-1.5 min-w-0"
            class:opacity-60={hasEnabled && !enabled}
        >
            {#if icon}
                <Icon {icon} class="w-4 h-4 text-primary/80" />
            {/if}
            <h3 class="card-title text-sm min-w-0">{label}</h3>
            <slot name="label-trailing" />
        </div>
        <div class="flex items-center gap-2 text-xs">
            <!-- Optional trailing content area for chips/menus placed by parent -->
            <slot name="header-trailing" />
            {#if variant !== "select" && !showFillReadout}
                <span
                    class="font-semibold tabular-nums text-right whitespace-nowrap text-primary"
                    class:opacity-60={hasEnabled && !enabled}
                    >{displayValue} {unit}</span
                >
            {/if}
            {#if hasEnabled}
                {#if variant !== "select" && !showFillReadout}
                    <span class:opacity-60={!enabled}>•</span>
                {/if}
                <label
                    class="label cursor-pointer gap-2 text-xs flex-row-reverse"
                >
                    <md-gb-switch
                        bind:this={switchEl}
                        aria-label={hasEnabled ? `Enable ${label}` : "Enabled"}
                        on:change={handleToggle}
                    ></md-gb-switch>
                    <span class="label-text">Enabled</span>
                </label>
            {/if}
        </div>
    </div>
    <div
        class:opacity-40={(hasEnabled && !enabled) || disabled}
        class={showFillReadout
            ? "flex-1 min-h-0 flex flex-col items-center justify-center px-2"
            : "flex-1 min-h-0 flex items-center gap-3"}
        class:gap-8={showFillReadout &&
            cardSize.height >= FILL_READOUT_LARGE_HEIGHT}
        class:gap-6={showFillReadout &&
            cardSize.height < FILL_READOUT_LARGE_HEIGHT}
    >
        {#if showFillReadout}
            <div class="text-center">
                <div class={fillValueClass}>
                    {displayValue}<span class="text-2xl opacity-50 ml-0.5"
                        >{unit}</span
                    >
                </div>
            </div>
        {/if}
        {#if variant === "select"}
            <div class="flex-1 flex items-center">
                <md-outlined-select
                    class="w-full"
                    label={label}
                    value={String(value ?? "")}
                    on:change={handleSelectChange}
                    disabled={hasEnabled && !enabled}
                >
                    {#if value != null && value !== "" && !options.includes(String(value))}
                        <md-select-option value={String(value)}>
                            <div slot="headline">
                                {String(value)} (unavailable)
                            </div>
                        </md-select-option>
                    {/if}
                    {#each options as opt (opt)}
                        <md-select-option value={opt}>
                            <div slot="headline">{opt}</div>
                        </md-select-option>
                    {/each}
                </md-outlined-select>
            </div>
        {:else}
            <div
                class="relative isolate flex items-center w-full"
                class:flex-1={!showFillReadout}
                class:max-w-md={showFillReadout}
            >
                {#if capMinPct != null}
                    <div
                        aria-hidden="true"
                        class="absolute top-1/2 -translate-y-1/2 h-1 rounded-full pointer-events-none bg-warning/50 z-10"
                        style={`left: 0; right: ${100 - capMinPct}%;`}
                    ></div>
                {/if}
                {#if capLeftPct != null}
                    <div
                        aria-hidden="true"
                        class="absolute top-1/2 -translate-y-1/2 h-1 rounded-full pointer-events-none bg-warning/50 z-10"
                        style={`left: ${capLeftPct}%; right: 0;`}
                    ></div>
                {/if}
                <md-slider
                    {min}
                    {max}
                    {step}
                    {disabled}
                    value={Number(value)}
                    aria-label={label}
                    class="relative z-20 w-full"
                    on:input={handleInput}
                    on:change={handleChange}
                ></md-slider>
            </div>
        {/if}
    </div>
</div>

<style>
    /* DaisyUI sets a disabled select's style, which clashes our own opacity style. */
    select:disabled {
        border-color: var(--surface-border);
        background-color: oklch(var(--b1));
        color: inherit;
    }
</style>
