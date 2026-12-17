<script lang="ts">
    export let healthy = false;
    export let cliPresent: boolean = true;
    export let editing = false;

    const repoLink = "https://github.com/ServerReset/framework-control/tree/main";
    const MAIN_PAGE = `${import.meta.env.BASE_URL}assets/main-page.jpg`;
    const IMG_DESKTOP = `${import.meta.env.BASE_URL}assets/desktop.jpg`;
    const IMG_16 = `${import.meta.env.BASE_URL}assets/laptop-16.jpg`;
    const IMG_13 = `${import.meta.env.BASE_URL}assets/laptop-13.jpg`;
    const IMG_12 = `${import.meta.env.BASE_URL}assets/laptop-12.jpg`;

    import { DefaultService, type SystemInfo } from "../api";
    import { getScreenResolution } from "../lib/device";
    import Icon from "@iconify/svelte";
    import { onDestroy } from "svelte";
    import SettingsModal from "./SettingsModal.svelte";
    import InfoChip from "./InfoChip.svelte";
    import LogsModal from "./LogsModal.svelte";
    import DashboardLayoutMenu from "./DashboardLayoutMenu.svelte";
    import { gtSemver } from "../lib/semver";
    import { tooltip } from "../lib/tooltip";
    import { isLinux } from "../lib/platform";

    const LINUX_INSTALL_DOC =
        "https://github.com/ozturkkl/framework-control/blob/main/LINUX_INSTALL.MD";
    const ARCH_INSTALL_URL = `${LINUX_INSTALL_DOC}#arch-linux-aur`;
    const NIXOS_INSTALL_URL = `${LINUX_INSTALL_DOC}#nixos`;

    const INSTALL_COMMAND =
        "curl -fsSL https://raw.githubusercontent.com/ozturkkl/framework-control/main/install-linux.sh | sudo bash";

    let copySuccess = false;
    let copyTimeout: ReturnType<typeof setTimeout> | null = null;

    async function copyInstallCommand() {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(INSTALL_COMMAND);
            } else {
                // The Clipboard API needs a secure context, but the local app
                // can be opened over plain HTTP on a LAN address.
                const area = document.createElement("textarea");
                area.value = INSTALL_COMMAND;
                area.setAttribute("readonly", "");
                area.style.position = "fixed";
                area.style.opacity = "0";
                document.body.appendChild(area);
                area.select();
                document.execCommand("copy");
                area.remove();
            }
            copySuccess = true;
            if (copyTimeout) clearTimeout(copyTimeout);
            copyTimeout = setTimeout(() => {
                copySuccess = false;
            }, 2000);
        } catch (err) {
            console.error("Failed to copy:", err);
        }
    }

    onDestroy(() => {
        if (copyTimeout) clearTimeout(copyTimeout);
    });

    let fetchedVersions = false;
    let displayTitle = "Your Laptop";
    let openImage = IMG_13;
    let toolVersion: string | null = null;

    $: {
        const t = displayTitle.toLowerCase();
        if (t.includes("desktop")) {
            openImage = IMG_DESKTOP;
        } else if (t.includes("16")) {
            openImage = IMG_16;
        } else if (t.includes("12")) {
            openImage = IMG_12;
        } else if (t.includes("13")) {
            openImage = IMG_13;
        } else {
            openImage = MAIN_PAGE;
        }
    }

    let bios: string | null = null;
    let sys: SystemInfo = {
        cpu: "",
        memory_total_mb: 0,
        os: "",
        dgpu: "",
    };

    const screenRes = getScreenResolution();

    // Use platform-specific installer URL if OS is detected
    $: platformInstallerUrl = isLinux()
        ? "https://github.com/ozturkkl/framework-control/blob/main/LINUX_INSTALL.MD"
        : "https://github.com/ozturkkl/framework-control/releases/latest/download/framework-control-service-x86_64.msi";

    async function fetchDeviceVersions() {
        try {
            const v = await DefaultService.getVersions();
            if (v.mainboard_type) displayTitle = v.mainboard_type;
            if (v.uefi_version) bios = v.uefi_version;
            toolVersion = v.tool_version?.trim() || null;
        } catch {
            console.error("Failed to fetch versions");
        }
    }

    $: if (healthy && !fetchedVersions) {
        (async () => {
            await fetchDeviceVersions();
            fetchedVersions = true;
        })();
    }

    $: if (healthy && !sys.cpu) {
        (async () => {
            try {
                sys = await DefaultService.getSystemInfo();
            } catch {
                sys = {
                    cpu: "Unknown CPU",
                    memory_total_mb: 0,
                    os: "Unknown",
                    dgpu: "Unknown GPU",
                };
            }
        })();
    }

    function fmtMem(mb?: number) {
        if (!mb) return "—";
        // RAM modules come in 8 GB steps; snap to the nearest step so the
        // firmware-reserved few hundred MB don't turn 64 GB into 62 GB.
        const gb = Math.max(8, Math.round(mb / 1024 / 8) * 8);
        return `${gb} GB`;
    }

    let showSettings = false;
    let showLogs = false;
    let statusBtn: HTMLElement;
    let statusTipVisible = false;

    // Update check state (for settings dot)
    let currentServiceVersion: string | null = null;
    let latestServiceVersion: string | null = null;
    let updatesPaused: boolean = false;
    let hasUpdate: boolean = false;

    function loadUpdatePrefs() {
        updatesPaused = localStorage.getItem("fc_updates_paused") === "1";
    }
    loadUpdatePrefs();

    // Listen for updates paused changes
    if (typeof window !== "undefined") {
        window.addEventListener("fc_updates_paused_changed", () => {
            loadUpdatePrefs();
        });
    }
    // Trigger one check when becoming healthy (or if already healthy at mount)
    let prevHealthy = false;
    $: if (healthy && !prevHealthy) {
        prevHealthy = healthy;
        checkServiceUpdateOnce();
    }

    async function checkServiceUpdateOnce() {
        try {
            const j = await DefaultService.checkUpdate();
            currentServiceVersion =
                (j.current_version ?? null)?.toString().trim() || null;
            latestServiceVersion =
                (j.latest_version ?? null)?.toString().trim() || null;
        } catch {}
    }

    $: hasUpdate =
        currentServiceVersion && latestServiceVersion
            ? gtSemver(latestServiceVersion, currentServiceVersion) &&
              !updatesPaused
            : false;
</script>

<div class="card bg-base-100 shadow relative z-20">
    <div class="card-body p-4">
        <div
            class={healthy
                ? "flex flex-col lg:flex-row gap-6"
                : "flex flex-col lg:flex-row gap-8 items-center"}
        >
            <div
                class="rounded-[1.75rem] overflow-hidden shadow-lg relative {healthy
                    ? 'hidden lg:block w-64 shrink-0'
                    : 'w-1/2 max-lg:mx-auto'}"
                style="aspect-ratio: 3 / 2;"
            >
                <img
                    src={MAIN_PAGE}
                    alt="Framework laptop lid closed"
                    class="absolute inset-0 w-full h-full object-cover"
                    style="opacity: {healthy ? 0 : 1}"
                />
                <img
                    src={openImage}
                    alt="Framework laptop lid open"
                    class="absolute inset-0 w-full h-full object-cover"
                    style="opacity: {healthy ? 1 : 0}"
                />
            </div>

            <div class="flex flex-col justify-evenly flex-1 min-w-0 w-full">
                {#if healthy}
                    <div class="flex items-center gap-3">
                        <div
                            class="lg:hidden rounded-2xl overflow-hidden relative w-20 h-14 shrink-0 bg-base-200"
                        >
                            <img
                                src={openImage}
                                alt="Lid open"
                                class="absolute inset-0 w-full h-full object-cover"
                            />
                        </div>
                        <svelte:element
                            this={healthy ? "h1" : "h2"}
                            class="text-2xl lg:text-3xl font-semibold tracking-tight min-w-0 truncate"
                        >
                            {displayTitle}
                        </svelte:element>
                        <div class="flex items-center gap-1 ml-auto shrink-0">
                            {#if cliPresent}
                                <button
                                    class="btn btn-sm btn-ghost gap-2 rounded-full pl-2 pr-3"
                                    aria-label="Connected"
                                    bind:this={statusBtn}
                                    on:mouseenter={() =>
                                        (statusTipVisible = true)}
                                    on:mouseleave={() =>
                                        (statusTipVisible = false)}
                                    on:focus={() => (statusTipVisible = true)}
                                    on:blur={() => (statusTipVisible = false)}
                                >
                                    <span class="relative flex w-2.5 h-2.5">
                                        <span
                                            class="absolute inline-flex h-full w-full rounded-full bg-success opacity-40"
                                        ></span>
                                        <span
                                            class="relative inline-flex w-2.5 h-2.5 rounded-full bg-success"
                                        ></span>
                                    </span>
                                    <span
                                        class="hidden lg:inline text-xs font-semibold"
                                        >Connected</span
                                    >
                                </button>
                            {:else}
                                <a
                                    class="btn btn-sm btn-error gap-2 rounded-full"
                                    href={platformInstallerUrl}
                                    aria-label="framework_tool missing — Reinstall"
                                    bind:this={statusBtn}
                                    on:mouseenter={() =>
                                        (statusTipVisible = true)}
                                    on:mouseleave={() =>
                                        (statusTipVisible = false)}
                                    on:focus={() => (statusTipVisible = true)}
                                    on:blur={() => (statusTipVisible = false)}
                                >
                                    <Icon
                                        icon="mdi:alert-circle-outline"
                                        class="w-4 h-4"
                                    />
                                    <span class="hidden lg:inline"
                                        >framework_tool missing</span
                                    >
                                </a>
                                <md-gb-icon-button
                                    color="standard"
                                    size="sm"
                                    aria-label="View logs"
                                    on:click={() => (showLogs = true)}
                                >
                                    <Icon
                                        icon="mdi:text-box-search-outline"
                                        class="w-5 h-5"
                                    />
                                </md-gb-icon-button>
                            {/if}
                            <div
                                use:tooltip={{
                                    anchor: statusBtn,
                                    visible: statusTipVisible,
                                    attachGlobalDismiss: false,
                                }}
                                class="pointer-events-none bg-base-100 px-2 py-1 rounded-box border surface-border shadow text-xs text-center {cliPresent
                                    ? ''
                                    : 'lg:!hidden'}"
                            >
                                {#if cliPresent}
                                    Connected
                                {:else}
                                    framework_tool missing — Reinstall
                                {/if}
                            </div>
                            <DashboardLayoutMenu {editing} on:toggleEdit />
                            <md-gb-icon-button
                                color="standard"
                                size="sm"
                                class="relative"
                                aria-label="Open settings"
                                on:click={() => (showSettings = true)}
                            >
                                <Icon icon="mdi:cog-outline" class="w-5 h-5" />
                                {#if hasUpdate}
                                    <md-gb-badge
                                        class="update-dot absolute top-1 right-1 z-10 pointer-events-none animate-pulse"
                                    ></md-gb-badge>
                                {/if}
                            </md-gb-icon-button>
                            <md-gb-icon-button
                                color="standard"
                                size="sm"
                                aria-label="Open GitHub repository"
                                on:click={() =>
                                    window.open(
                                        repoLink,
                                        "_blank",
                                        "noopener,noreferrer",
                                    )}
                            >
                                <Icon icon="mdi:github" class="w-5 h-5" />
                            </md-gb-icon-button>
                        </div>
                    </div>
                    {#if showSettings}
                        <SettingsModal
                            on:close={() => {
                                showSettings = false;
                                fetchedVersions = false;
                            }}
                        />
                    {/if}
                    {#if showLogs}
                        <LogsModal on:close={() => (showLogs = false)} />
                    {/if}
                    <hr class="my-2 border surface-border" />
                    {#if sys}
                        <div class="chip-row">
                            <InfoChip
                                icon="lets-icons:cpu"
                                label={sys.cpu || "Unknown CPU"}
                            />
                            {#if sys.dgpu}
                                <InfoChip
                                    icon="hugeicons:gpu"
                                    label={sys.dgpu}
                                />
                            {/if}
                            <InfoChip
                                icon="fluent:memory-16-regular"
                                label={`${fmtMem(sys.memory_total_mb)} RAM`}
                            />
                            <InfoChip
                                icon={sys.os === "Windows"
                                    ? "mdi:microsoft-windows"
                                    : sys.os === "Linux"
                                      ? "mdi:linux"
                                      : "clarity:hard-disk-line"}
                                label={`OS: ${sys.os}`}
                            />
                            {#if bios}
                                <InfoChip
                                    icon="ix:firmware"
                                    label={`BIOS: ${bios}`}
                                />
                            {/if}
                            {#if screenRes}
                                <InfoChip
                                    icon="jam:screen"
                                    label={`Screen: ${screenRes.width}×${screenRes.height}`}
                                />
                            {/if}
                            {#if currentServiceVersion}
                                <InfoChip
                                    icon="mdi:application-outline"
                                    label={`framework-control: ${currentServiceVersion}`}
                                />
                            {/if}
                            {#if cliPresent && toolVersion}
                                <InfoChip
                                    icon="mdi:console"
                                    label={`framework_tool: ${toolVersion}`}
                                />
                            {/if}
                        </div>
                    {/if}
                {:else}
                    <div class="space-y-4 lg:space-y-6">
                        <h1
                            class="text-4xl lg:text-6xl font-extrabold leading-[1.05] tracking-tighter"
                        >
                            Make your Framework <span class="text-primary"
                                >come alive</span
                            >
                        </h1>
                        <p class="opacity-70 leading-relaxed text-base lg:text-lg max-w-prose">
                            Install the background service to unlock live
                            telemetry, fan control and more.{#if isLinux()}
                                {" "}Also on <a
                                    class="link link-primary"
                                    href={ARCH_INSTALL_URL}
                                    target="_blank"
                                    rel="noreferrer noopener">Arch</a
                                >
                                ·
                                <a
                                    class="link link-primary"
                                    href={NIXOS_INSTALL_URL}
                                    target="_blank"
                                    rel="noreferrer noopener">Nix</a
                                >.{/if}
                        </p>
                        {#if isLinux()}
                            <div class="space-y-3">
                                <div class="flex gap-2 items-center">
                                    <div
                                        class="flex-1 bg-base-200/60 border surface-border rounded-2xl px-4 py-3 font-mono text-sm flex items-center overflow-x-auto"
                                    >
                                        <code class="whitespace-nowrap"
                                            >{INSTALL_COMMAND}</code
                                        >
                                    </div>
                                    <button
                                        class="btn btn-primary px-4"
                                        on:click={copyInstallCommand}
                                        aria-label="Copy install command"
                                    >
                                        {#if copySuccess}
                                            <Icon
                                                icon="mdi:check"
                                                class="w-5 h-5"
                                            />
                                        {:else}
                                            <Icon
                                                icon="mdi:content-copy"
                                                class="w-5 h-5"
                                            />
                                        {/if}
                                    </button>
                                </div>
                                <div class="flex items-center gap-3">
                                    <a
                                        class="btn btn-ghost btn-sm gap-2"
                                        href={LINUX_INSTALL_DOC}
                                        target="_blank"
                                        rel="noreferrer noopener"
                                    >
                                        Manual Install Instructions
                                        <Icon
                                            icon="mdi:open-in-new"
                                            class="w-4 h-4"
                                        />
                                    </a>
                                    <div class="flex-1"></div>
                                    <a
                                        class="btn btn-ghost btn-sm px-4"
                                        href={repoLink}
                                        target="_blank"
                                        rel="noreferrer noopener"
                                        aria-label="Open GitHub repository"
                                    >
                                        <Icon
                                            icon="mdi:github"
                                            class="w-5 h-5"
                                        />
                                    </a>
                                </div>
                            </div>
                        {:else}
                            <div
                                class="flex items-center gap-6 lg:gap-4 flex-wrap"
                            >
                                <a
                                    class="btn btn-primary btn-md px-6"
                                    href={platformInstallerUrl ||
                                        "https://github.com/ozturkkl/framework-control"}
                                    >Download Service</a
                                >
                                <a
                                    class="btn btn-ghost btn-md px-4"
                                    href={repoLink}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                    aria-label="Open GitHub repository"
                                >
                                    <Icon icon="mdi:github" class="w-5 h-5" />
                                </a>
                                <span
                                    class="text-sm opacity-60 min-w-[14.5rem] whitespace-wrap w-0 flex-1"
                                    >Choose "More info" → "Run anyway". The page
                                    will update automatically.</span
                                >
                            </div>
                            <div class="text-sm opacity-60 whitespace-normal">
                                *You may see a warning when installing; if
                                you're paranoid, you can build the installer
                                yourself from the repo.
                            </div>
                        {/if}
                    </div>
                {/if}
            </div>
        </div>
    </div>
</div>
