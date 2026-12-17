<script lang="ts">
    import { createEventDispatcher, onMount, onDestroy, tick } from "svelte";
    import Icon from "@iconify/svelte";
    import { DefaultService, OpenAPI } from "../api";

    const dispatch = createEventDispatcher();

    let logs = "";
    let loading = true;
    let errorMessage: string | null = null;
    let logContainer: HTMLDivElement;
    let refreshInterval: number;

    let showErrors = true;
    let showWarnings = true;
    let showInfo = true;

    let visibleLineCount = 50;
    let allLogLines: string[] = [];
    let isLoadingMore = false;
    let savedScrollTop = 0;
    let savedScrollHeight = 0;

    function classifyLine(line: string): "error" | "warning" | "info" {
        const upper = line.toUpperCase();
        if (
            upper.includes("ERROR") ||
            upper.includes("PANIC") ||
            upper.includes("FAILED WITH RESULT") ||
            upper.includes("EXITED, CODE=EXITED")
        ) {
            return "error";
        }
        if (upper.includes("WARN")) return "warning";
        return "info";
    }

    function escapeHtml(text: string): string {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

    function filterLines(
        logLines: string[],
        errors: boolean,
        warnings: boolean,
        info: boolean,
    ): string[] {
        if (!logLines.length) return [];

        const filterMap = { error: errors, warning: warnings, info };

        return logLines.filter((line) => filterMap[classifyLine(line)]);
    }

    function colorizeLine(line: string): string {
        const type = classifyLine(line);
        const escaped = escapeHtml(line);
        if (type === "error")
            return `<span class="text-error">${escaped}</span>`;
        if (type === "warning")
            return `<span class="text-warning">${escaped}</span>`;
        return escaped;
    }

    $: allLogLines = logs ? logs.split("\n") : [];
    $: filteredLines = filterLines(
        allLogLines,
        showErrors,
        showWarnings,
        showInfo,
    );
    $: visibleLines = filteredLines.slice(-visibleLineCount);
    $: processedLogs = visibleLines.map(colorizeLine).join("\n");

    function toggleFilter(
        filterSetter: (value: boolean) => void,
        currentValue: boolean,
    ) {
        if (!logContainer) return;
        savedScrollTop = logContainer.scrollTop;
        savedScrollHeight = logContainer.scrollHeight;

        filterSetter(!currentValue);

        requestAnimationFrame(() => {
            if (!logContainer) return;
            const distanceFromBottom = savedScrollHeight - savedScrollTop;
            logContainer.scrollTop =
                logContainer.scrollHeight - distanceFromBottom;
        });
    }

    async function handleScroll() {
        if (!logContainer || isLoadingMore) return;

        if (
            logContainer.scrollTop < 100 &&
            visibleLineCount < filteredLines.length
        ) {
            isLoadingMore = true;
            const oldScrollHeight = logContainer.scrollHeight;

            visibleLineCount += 50;

            await tick();
            logContainer.scrollTop +=
                logContainer.scrollHeight - oldScrollHeight;

            isLoadingMore = false;
        }
    }

    async function fetchLogs(isInitialLoad = false) {
        if (isInitialLoad) loading = true;
        errorMessage = null;

        try {
            logs = await DefaultService.getLogs();
        } catch (e: unknown) {
            const apiError = e as { body?: { message?: string } };
            errorMessage = apiError?.body?.message || "Failed to fetch logs";
        } finally {
            if (isInitialLoad) {
                loading = false;
                tick().then(() => {
                    if (logContainer) {
                        logContainer.scrollTop = logContainer.scrollHeight;
                    }
                });
            }
        }
    }

    onMount(() => {
        fetchLogs(true);
        refreshInterval = window.setInterval(() => fetchLogs(), 3000);
    });

    onDestroy(() => {
        if (refreshInterval) clearInterval(refreshInterval);
    });

    function close() {
        dispatch("close");
    }
</script>

<md-dialog open on:closed={close}>
    <div slot="headline">Service Logs</div>

    <div slot="content" class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs opacity-70 mr-2">Filter:</span>
            <md-gb-button
                color={showErrors ? "filled" : "text"}
                size="xs"
                on:click={() =>
                    toggleFilter((v) => (showErrors = v), showErrors)}
            >
                <Icon icon="mdi:alert-circle" class="w-3.5 h-3.5" />
                Errors
            </md-gb-button>
            <md-gb-button
                color={showWarnings ? "filled" : "text"}
                size="xs"
                on:click={() =>
                    toggleFilter((v) => (showWarnings = v), showWarnings)}
            >
                <Icon icon="mdi:alert" class="w-3.5 h-3.5" />
                Warnings
            </md-gb-button>
            <md-gb-button
                color={showInfo ? "filled" : "text"}
                size="xs"
                on:click={() => toggleFilter((v) => (showInfo = v), showInfo)}
            >
                <Icon icon="mdi:information" class="w-3.5 h-3.5" />
                Info
            </md-gb-button>
        </div>

        {#if loading}
            <div class="flex h-[50vh] items-center justify-center">
                <div class="flex flex-col items-center gap-2">
                    <Icon
                        icon="mdi:loading"
                        class="w-8 h-8 animate-spin opacity-70"
                    />
                    <p class="text-sm opacity-70">Loading logs...</p>
                </div>
            </div>
        {:else if errorMessage}
            <div class="alert alert-error">
                <Icon icon="mdi:alert-circle" class="w-5 h-5" />
                <span>{errorMessage}</span>
            </div>
        {:else}
            <div
                class="h-[50vh] overflow-auto"
                bind:this={logContainer}
                on:scroll={handleScroll}
            >
                {#if visibleLineCount < filteredLines.length}
                    <div class="text-center py-2 text-xs opacity-50">
                        {isLoadingMore ? "Loading..." : "Scroll up for more"}
                    </div>
                {/if}
                <pre
                    class="text-xs md-surface-lowest p-4 rounded-box font-mono whitespace-pre-wrap break-words">{@html processedLogs}</pre>
            </div>
        {/if}
    </div>

    <div slot="actions">
        <md-gb-button color="tonal" size="sm" on:click={close}>Close</md-gb-button>
    </div>
</md-dialog>
