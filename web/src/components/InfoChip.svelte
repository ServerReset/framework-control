<script lang="ts">
    import Icon from "@iconify/svelte";

    export let icon: string;
    export let label: string;
</script>

<md-assist-chip {label}>
    <Icon slot="icon" {icon} class="w-4 h-4" />
</md-assist-chip>
