<script lang="ts">
    import { createEventDispatcher, onMount, onDestroy } from "svelte";
    import Icon from "@iconify/svelte";
    import ShortcutInstaller from "./ShortcutInstaller.svelte";
    import LogsModal from "./LogsModal.svelte";
    import {
        DefaultService,
        type FrameworkToolVersions,
    } from "../api";
    import { gtSemver } from "../lib/semver";
    import { themes } from "../lib/themes";
    import { isLinux } from "../lib/platform";
    import { configStore, followConfig, patch } from "../lib/config";
    import AnnouncementModal from "./AnnouncementModal.svelte";
    import { announcement } from "../lib/announcement";
    const dispatch = createEventDispatcher();
    function close() {
        dispatch("close");
    }

    let currentVersion: string;
    let latestVersion: string;
    let newVersionAvailable: boolean = false;

    type M3Switch = HTMLElement & { selected: boolean };
    let autoInstall: boolean = false;
    let autoInstallSwitch: M3Switch | null = null;
    $: if (autoInstallSwitch && autoInstallSwitch.selected !== autoInstall)
        autoInstallSwitch.selected = autoInstall;
    let updatesPaused: boolean =
        localStorage.getItem("fc_updates_paused") === "1";

    let isChecking: boolean = false;
    let isPaused: boolean = false;
    let applying = false;
    let errorMessage: string | null = null;
    let showLogs = false;
    let updatesEnabled = true;

    // Theme handling (DaisyUI)
    let theme: string = themes.current;
    async function selectTheme(value: string) {
        theme = themes.apply(value);
        localStorage.setItem("fc_theme", theme);
        // Persist to backend for cross-client consistency
        try {
            await patch({ ui: { theme } });
        } catch {
            // non-fatal; leave localStorage applied
        }
    }

    let showAnnouncement = false;

    async function checkUpdate() {
        try {
            isChecking = true;
            const data = await DefaultService.checkUpdate();
            currentVersion = data.current_version?.toString().trim();
            latestVersion = data.latest_version?.toString().trim();
            updatesEnabled = data.updates_enabled !== false;
            errorMessage = null;
        } catch {
            errorMessage = "Failed to check for updates!";
        } finally {
            isChecking = false;
        }
    }

    async function applyUpdate() {
        applying = true;
        let success = false;
        try {
            await DefaultService.applyUpdate();
            await new Promise((resolve) => setTimeout(resolve, 5000));
            errorMessage = null;
            success = true;
            if (typeof window !== "undefined") {
                window.location.reload();
            }
        } catch (e: unknown) {
            const apiError = e as { body?: { message?: string } };
            errorMessage = apiError?.body?.message || "Failed to apply update!";
        } finally {
            applying = false;
            if (success) {
                await checkUpdate();
            }
        }
    }

    async function onToggleAutoInstall(event: Event) {
        const target = event.currentTarget as M3Switch | null;
        const nextValue = target?.selected ?? autoInstall;
        const previousValue = !nextValue;
        try {
            await patch({
                updates: { auto_install: nextValue },
            });
            errorMessage = null;
            // If enabling auto-install, reuse existing applyUpdate() and then re-check
            if (nextValue && newVersionAvailable) {
                await applyUpdate();
            }
        } catch {
            // Revert UI state if backend update fails
            autoInstall = previousValue;
            errorMessage = "Failed to set auto update preference!";
        }
    }

    async function pauseUpdates() {
        updatesPaused = true;
        localStorage.setItem("fc_updates_paused", "1");
        if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("fc_updates_paused_changed"));
        }
        // If auto-install was enabled, disable it and inform backend
        if (autoInstall) {
            autoInstall = false;
            try {
                await patch({
                    updates: { auto_install: false },
                });
                errorMessage = null;
            } catch {
                autoInstall = true;
                errorMessage = "Failed to pause updates!";
            }
        }
    }

    async function unpauseUpdates() {
        updatesPaused = false;
        localStorage.removeItem("fc_updates_paused");
        if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("fc_updates_paused_changed"));
        }
        await checkUpdate();
    }

    // framework_tool version: the select mirrors the active version, changing it
    // is a one-off install attempt ("" = the persisted "latest" path).
    let toolVersions: FrameworkToolVersions | null = null;
    let onLatest: boolean = false;
    let toolSelection: string = "";
    let toolBusy: boolean = false;
    let toolError: string | null = null;
    const TOOL_INSTALL_FAILED = "Install failed; check the service logs.";
    const TOOL_UNKNOWN = "?";

    async function loadToolVersions() {
        try {
            const versions = await DefaultService.getFrameworkToolVersions();
            onLatest = !!$configStore.config?.framework_tool?.latest;
            toolVersions = versions;
            toolSelection = onLatest
                ? ""
                : versions.current_version
                  ? `v${versions.current_version}`
                  : TOOL_UNKNOWN;
            toolError = null;
        } catch {
            toolError = "Failed to load framework_tool versions!";
        }
    }

    async function waitForToolCurrentVersion(expectedTag: string) {
        const expected = expectedTag.replace(/^v/, "");
        for (let i = 0; i < 10; i++) {
            try {
                const versions = await DefaultService.getFrameworkToolVersions();
                const cur = versions.current_version ?? null;
                if (expected ? cur === expected : cur != null) return;
            } catch {}
            await new Promise((r) => setTimeout(r, 500));
        }
    }

    async function onToolSelectChange(event: Event) {
        toolSelection = (event.currentTarget as HTMLSelectElement).value;
        await onToolVersionChange();
    }

    async function onToolVersionChange() {
        toolBusy = true;
        toolError = null;
        try {
            await DefaultService.switchFrameworkToolVersion({
                version: toolSelection || undefined,
            });
            await waitForToolCurrentVersion(toolSelection);
            await loadToolVersions();
        } catch {
            toolError = TOOL_INSTALL_FAILED;
        } finally {
            toolBusy = false;
        }
    }

    $: currentTag = toolVersions?.current_version
        ? `v${toolVersions.current_version}`
        : "";
    $: latestTag = toolVersions?.latest_tag ?? "";
    $: latestDesynced =
        onLatest &&
        !!currentTag &&
        !!latestTag &&
        currentTag !== latestTag;
    $: toolTags =
        currentTag && !(toolVersions?.available_tags ?? []).includes(currentTag)
            ? [currentTag, ...(toolVersions?.available_tags ?? [])]
            : (toolVersions?.available_tags ?? []);

    onDestroy(
        followConfig({
            select: (c) => ({
                auto_install: !!c.updates?.auto_install,
                theme: c.ui?.theme,
                latest: !!c.framework_tool?.latest,
            }),
            apply: (s) => {
                autoInstall = s.auto_install;
                if (s.theme) theme = themes.normalize(s.theme);
                onLatest = s.latest;
            },
        }),
    );

    // auto-check on mount and load tool versions
    onMount(() => {
        checkUpdate();
        loadToolVersions();
    });

    $: newVersionAvailable =
        currentVersion && latestVersion
            ? gtSemver(latestVersion, currentVersion)
            : false;

    $: isPaused = updatesPaused;
</script>

<md-dialog open on:closed={close}>
    <div slot="headline">Settings</div>
    <div slot="content" class="space-y-4">
            <section class="flex flex-wrap items-center gap-4">
                <div class="grow space-y-1">
                    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h4 class="font-semibold flex items-center gap-2">
                            <Icon icon="mdi:update" class="w-4 h-4 text-primary" />
                            Updates
                        </h4>
                        {#if isPaused}
                            <span class="status-label">
                                <md-gb-badge class="status-dot dot-neutral"
                                ></md-gb-badge>
                                Updates paused · {currentVersion}
                            </span>
                        {:else if !updatesEnabled}
                            <span class="status-label">
                                <md-gb-badge class="status-dot dot-neutral"
                                ></md-gb-badge>
                                Version {currentVersion}
                            </span>
                        {:else if newVersionAvailable}
                            <span class="status-label">
                                <md-gb-badge class="status-dot dot-warning"
                                ></md-gb-badge>
                                v{currentVersion} → v{latestVersion}
                            </span>
                        {:else if currentVersion && latestVersion}
                            <span class="status-label">
                                <md-gb-badge class="status-dot dot-success"
                                ></md-gb-badge>
                                Up to date · v{currentVersion}
                            </span>
                        {:else}
                            <span class="status-label">
                                <md-gb-badge
                                    class="status-dot dot-neutral animate-pulse"
                                ></md-gb-badge>
                                Checking…
                            </span>
                        {/if}
                        {#if $announcement}
                            <md-assist-chip
                                label="What's new"
                                elevated
                                on:click={() => (showAnnouncement = true)}
                            >
                                <Icon
                                    slot="icon"
                                    icon="mdi:bullhorn"
                                    class="w-4 h-4"
                                />
                            </md-assist-chip>
                        {/if}
                    </div>
                    <div class="text-xs opacity-70 space-y-1 mt-1">
                        {#if isPaused}
                            <div>You've paused update notifications.</div>
                            <div>
                                Click "Unpause" to resume update notifications.
                            </div>
                        {:else if !updatesEnabled}
                            <div>
                                In-app updates are not available for this install.
                                Use your package manager to upgrade.
                            </div>
                        {:else if newVersionAvailable}
                            <div>
                                Click "Install" to download and install the
                                latest version.
                            </div>
                            <div>Your settings will be preserved.</div>
                        {:else if currentVersion && latestVersion}
                            <div>You're on the latest version. 🥳</div>
                        {/if}
                    </div>
                    {#if errorMessage}
                        <div class="m3-error-banner py-1 px-3 text-xs mt-6">
                            <Icon icon="mdi:alert-circle" class="w-4 h-4" />
                            <span>{errorMessage}</span>
                        </div>
                    {/if}
                </div>
                <div
                    class="grow basis-[min-content] flex flex-row-reverse flex-wrap items-center gap-2"
                >
                    {#if isPaused || newVersionAvailable}
                        <div class="flex items-center gap-2">
                            {#if isPaused}
                                <md-gb-button
                                    color="filled"
                                    size="sm"
                                    on:click={unpauseUpdates}
                                >
                                    Unpause
                                </md-gb-button>
                            {:else if newVersionAvailable}
                                <md-gb-button
                                    color="text"
                                    size="sm"
                                    on:click={pauseUpdates}
                                    disabled={applying}>Pause</md-gb-button
                                >
                                <md-gb-button
                                    color="filled"
                                    size="sm"
                                    on:click={() => {
                                        if (!applying) applyUpdate();
                                    }}
                                >
                                    {#if applying}
                                        <Icon
                                            icon="mdi:loading"
                                            class="w-4 h-4 animate-spin"
                                        />
                                        Installing
                                    {:else}
                                        <Icon icon="mdi:download" class="w-4 h-4" />
                                        Install
                                    {/if}
                                </md-gb-button>
                            {/if}
                        </div>
                    {/if}
                    {#if updatesEnabled}
                        <label
                            class="label p-0 cursor-pointer gap-2 text-xs whitespace-nowrap"
                        >
                            <span class="label-text" class:opacity-50={isPaused}
                                >Automatically keep up to date</span
                            >
                            <md-gb-switch
                                bind:this={autoInstallSwitch}
                                aria-label="Automatically keep up to date"
                                disabled={isPaused || applying}
                                on:change={onToggleAutoInstall}
                            ></md-gb-switch>
                        </label>
                    {/if}
                </div>
            </section>
            <md-divider class="my-4"></md-divider>
            <section class="space-y-3">
                <div>
                    <h4 class="font-semibold flex items-center gap-2">
                        <Icon
                            icon="mdi:palette-outline"
                            class="w-4 h-4 text-primary"
                        />
                        Theme
                    </h4>
                    <p class="text-xs opacity-70">
                        Choose a look and feel · every theme uses the M3
                        Expressive shape and motion system
                    </p>
                </div>
                <div
                    class="grid grid-cols-2 gap-2 sm:grid-cols-4"
                    role="group"
                    aria-label="Select theme"
                >
                    {#each themes.options as option (option.value)}
                        {@const selected =
                            themes.normalize(theme) === option.value}
                        <md-gb-card
                            interactive
                            aria-pressed={selected}
                            class="w-full {selected
                                ? 'theme-tile-selected'
                                : ''}"
                            on:click={() => selectTheme(option.value)}
                        >
                            <div class="p-2 text-left">
                                <div
                                    class="h-9 overflow-hidden rounded-xl flex bg-base-100"
                                    data-theme={option.value === "system"
                                        ? undefined
                                        : option.value}
                                >
                                    <span class="flex-1 bg-primary"></span>
                                    <span class="flex-1 bg-base-100"></span>
                                    <span class="flex-1 bg-base-200"></span>
                                    <span
                                        class="w-2 bg-secondary"
                                        aria-hidden="true"
                                    ></span>
                                    <span
                                        class="w-2 bg-success"
                                        aria-hidden="true"
                                    ></span>
                                    <span
                                        class="w-2 bg-error"
                                        aria-hidden="true"
                                    ></span>
                                </div>
                                <div class="mt-1 flex items-center gap-1">
                                    {#if selected}
                                        <Icon
                                            icon="mdi:check-circle"
                                            class="w-3 h-3 text-primary"
                                        />
                                    {/if}
                                    <span
                                        class="truncate text-[11px] font-medium"
                                        >{option.label}</span
                                    >
                                </div>
                            </div>
                        </md-gb-card>
                    {/each}
                </div>
            </section>
            <md-divider class="my-4"></md-divider>
            <section class="flex items-center justify-between gap-4">
                <div>
                    <h4 class="font-semibold flex items-center gap-2">
                        <Icon icon="mdi:console" class="w-4 h-4 text-primary" />
                        framework_tool Version
                    </h4>
                    <p class="text-xs opacity-70">
                        Selecting a version installs and switches to it
                    </p>
                    {#if toolError}
                        <p class="text-xs text-error">{toolError}</p>
                    {:else if latestDesynced}
                        <p class="text-xs text-warning">
                            Latest is enabled but running {currentTag}
                        </p>
                    {/if}
                </div>
                {#if toolVersions}
                    <md-outlined-select
                        class="min-w-[12rem]"
                        label="framework_tool"
                        value={toolSelection}
                        disabled={toolBusy}
                        on:change={onToolSelectChange}
                    >
                        <md-select-option
                            value=""
                            selected={toolSelection === ""}
                        >
                            <div slot="headline">
                                Latest{toolVersions.latest_tag
                                    ? ` (${toolVersions.latest_tag})`
                                    : ""}
                            </div>
                        </md-select-option>
                        {#if toolSelection === TOOL_UNKNOWN}
                            <md-select-option
                                value={TOOL_UNKNOWN}
                                selected={toolSelection === TOOL_UNKNOWN}
                            >
                                <div slot="headline">Unknown</div>
                            </md-select-option>
                        {/if}
                        {#each toolTags as tag (tag)}
                            <md-select-option
                                value={tag}
                                selected={toolSelection === tag}
                            >
                                <div slot="headline">{tag}</div>
                            </md-select-option>
                        {/each}
                    </md-outlined-select>
                {:else}
                    <div
                        class="skeleton h-14 w-[12rem] rounded-lg"
                        aria-label="Loading framework_tool versions"
                    ></div>
                {/if}
            </section>
            <md-divider class="my-4"></md-divider>
            <section class="flex items-center justify-between gap-4">
                <div>
                    <h4 class="font-semibold flex items-center gap-2">
                        <Icon
                            icon="mdi:monitor-dashboard"
                            class="w-4 h-4 text-primary"
                        />
                        {isLinux() ? "Desktop Entry" : "Desktop Shortcuts"}
                    </h4>
                    <p class="text-xs opacity-70">
                        {isLinux()
                            ? "Create application launcher entry for quick access"
                            : "Create Start Menu and Desktop shortcuts for quick access"}
                    </p>
                </div>
                <ShortcutInstaller />
            </section>
            <md-divider class="my-4"></md-divider>
            <section class="flex items-center justify-between gap-4">
                <div>
                    <h4 class="font-semibold flex items-center gap-2">
                        <Icon
                            icon="mdi:text-box-search-outline"
                            class="w-4 h-4 text-primary"
                        />
                        Logs
                    </h4>
                    <p class="text-xs opacity-70">
                        View recent service logs for troubleshooting
                    </p>
                </div>
                <md-gb-button
                    color="tonal"
                    size="sm"
                    on:click={() => (showLogs = true)}
                >
                    <Icon icon="mdi:text-box-search-outline" class="w-4 h-4" />
                    View Logs
                </md-gb-button>
            </section>
            <md-divider class="my-4"></md-divider>
            <section class="flex items-center justify-between gap-4">
                <div>
                    <h4 class="font-semibold flex items-center gap-2">
                        <Icon icon="mdi:heart-outline" class="w-4 h-4 text-primary" />
                        Support the Project
                    </h4>
                    <p class="text-xs opacity-70">
                        Framework Control is free and open source. If it's useful
                        to you, consider supporting its development
                    </p>
                </div>
                <a
                    class="btn btn-sm btn-tonal"
                    href="https://github.com/sponsors/ozturkkl"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <Icon icon="mdi:heart" class="w-4 h-4 text-error" />
                    Sponsor
                </a>
            </section>
    </div>
    <div slot="actions">
        <md-gb-button color="tonal" size="sm" on:click={close}>Close</md-gb-button>
    </div>
</md-dialog>

{#if showLogs}
    <LogsModal on:close={() => (showLogs = false)} />
{/if}
{#if showAnnouncement && $announcement}
    <AnnouncementModal
        announcement={$announcement}
        on:close={() => (showAnnouncement = false)}
    />
{/if}
