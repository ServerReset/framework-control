<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import Icon from "@iconify/svelte";
    import { configStore, patch } from "../lib/config";
    import type { Announcement } from "../lib/announcement";

    export let announcement: Announcement;

    const dispatch = createEventDispatcher<{ close: void }>();

    let formEl: HTMLFormElement;
    let hideFuture = !!$configStore.config?.ui?.announcements?.disabled;
    type M3Switch = HTMLElement & { selected: boolean };
    let hideSwitch: M3Switch | null = null;
    $: if (hideSwitch && hideSwitch.selected !== hideFuture) hideSwitch.selected = hideFuture;
    let saving = false;
    let errorMessage: string | null = null;

    function onHideChange(e: Event) {
        hideFuture = (e.currentTarget as M3Switch).selected;
    }

    async function dismiss() {
        if (saving || !formEl.reportValidity()) return;
        saving = true;
        errorMessage = null;
        try {
            await patch({
                ui: {
                    announcements: {
                        disabled: hideFuture,
                        seen_date: announcement.date,
                    },
                },
            });
            dispatch("close");
        } catch (e) {
            errorMessage = e instanceof Error ? e.message : String(e);
        } finally {
            saving = false;
        }
    }
</script>

<md-dialog open on:closed={() => dispatch("close")}>
    <form
        slot="content"
        id="announcement-form"
        class="flex flex-col gap-3"
        bind:this={formEl}
        on:submit|preventDefault={dismiss}
    >
        <div class="announcement prose prose-sm max-w-none">
            <!-- Sanitized by DOMPurify in lib/announcement. -->
            {@html announcement.html}
        </div>
        {#if errorMessage}
            <div class="alert alert-error py-1 px-3 text-xs">
                <Icon icon="mdi:alert-circle" class="w-4 h-4" />
                <span>{errorMessage}</span>
            </div>
        {/if}
        <label class="label cursor-pointer justify-start gap-2 text-xs">
            <md-gb-switch
                bind:this={hideSwitch}
                aria-label="Don't show announcements in the future"
                on:change={onHideChange}
            ></md-gb-switch>
            <span class="label-text"
                >Don't show announcements in the future</span
            >
        </label>
    </form>
    <div slot="actions">
        <md-gb-button
            color="tonal"
            size="sm"
            disabled={saving}
            on:click={() => formEl?.requestSubmit()}
        >
            Close
        </md-gb-button>
    </div>
</md-dialog>

<style>
    .announcement :global(iframe) {
        width: 100%;
        aspect-ratio: 16 / 9;
    }
</style>
