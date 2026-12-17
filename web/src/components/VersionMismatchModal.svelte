<script lang="ts">
    import Icon from "@iconify/svelte";
    import { onMount } from "svelte";

    export let serviceCurrent: string | null = null;
    export let serviceLatest: string | null = null;
    export let apiOrigin: string = window.location.origin;
    export let repoUrl: string =
        "https://github.com/ServerReset/framework-control/releases";

    const appUrl = apiOrigin.replace(/\/$/, "");

    let primaryBtnEl: HTMLAnchorElement | null = null;
    onMount(() => {
        // Move focus to primary action to avoid showing a focus border on the dialog box itself
        primaryBtnEl?.focus();
    });
</script>

<!-- Blocking gate: Escape and scrim clicks are deliberately swallowed. -->
<md-dialog open on:cancel|preventDefault>
    <div slot="icon" class="flex">
        <Icon icon="mdi:alert" class="w-6 h-6 text-warning" />
    </div>
    <div slot="headline">Please switch to the local app</div>
    <div slot="content" class="space-y-2">
        <p class="text-sm opacity-80">
            You're using the hosted web app while your local service has an
            update available. To avoid version mismatches, continue in the
            local app or update the service.
        </p>
        <p class="text-xs opacity-70">
            Service version {serviceCurrent || "?"}
            {#if serviceLatest}
                → Latest {serviceLatest}
            {/if}
        </p>
    </div>
    <div slot="actions" class="flex flex-col md:flex-row gap-2 md:justify-end">
        <a class="btn btn-primary" href={appUrl} bind:this={primaryBtnEl}>
            <Icon icon="mdi:open-in-new" class="w-4 h-4" />
            Open local app
        </a>
        <a
            class="btn btn-tonal"
            href={repoUrl}
            target="_blank"
            rel="noreferrer noopener"
        >
            <Icon icon="mdi:github" class="w-4 h-4" />
            Releases
        </a>
    </div>
</md-dialog>
