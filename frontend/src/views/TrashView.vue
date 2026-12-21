<!-- 回收站入口页面：组织顶部类型标签与操作按钮、错误提示、表格组件和确认弹窗。 -->
<script setup lang="ts">
import { provide } from 'vue'
import '../styles/trash.css'

import TrashConfirmDialog from './trash/TrashConfirmDialog.vue'
import TrashTable from './trash/TrashTable.vue'
import { trashKey, useTrash } from './trash/useTrash'

const props = defineProps<{ active: boolean }>()
const state = useTrash(props)
provide(trashKey, state)

const { trash, selected, busy, error, restoreSelected, restoreAll, openConfirm } = state
</script>

<template>
  <div class="trash-shell">
    <div class="trash-topbar">
      <div class="trash-tabs" role="tablist" aria-label="回收站类型">
        <button type="button" class="trash-tab is-active" role="tab" aria-selected="true">发票</button>
        <button type="button" class="trash-tab" role="tab" aria-selected="false" disabled title="暂不支持">报销单</button>
        <button type="button" class="trash-tab" role="tab" aria-selected="false" disabled title="暂不支持">邮件</button>
      </div>
      <div class="trash-actions" aria-label="回收站操作">
        <button
          type="button"
          class="trash-btn trash-btn-outline-restore"
          :disabled="!selected.length || busy"
          @click="restoreSelected"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path fill="currentColor" d="m18.567 8.309-6.25-6.25a.625.625 0 0 0-1.067.44v3.153c-2.027.174-4.265 1.166-6.106 2.728-2.217 1.88-3.598 4.305-3.888 6.825a.937.937 0 0 0 1.616.749c.86-.915 3.917-3.808 8.378-4.063V15a.624.624 0 0 0 1.067.441l6.25-6.25a.625.625 0 0 0 0-.882M12.5 13.49V11.25a.625.625 0 0 0-.625-.625c-2.194 0-4.33.573-6.35 1.703A15.3 15.3 0 0 0 2.666 14.4c.453-1.863 1.595-3.634 3.285-5.067 1.814-1.539 4.028-2.458 5.923-2.458a.625.625 0 0 0 .625-.625V4.01l4.741 4.74z"/>
          </svg>
          恢复已选
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-outline-danger"
          :disabled="!selected.length || busy"
          @click="openConfirm('purge', [...selected])"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
          彻底删除已选
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-solid-restore"
          :disabled="!trash.length || busy"
          @click="restoreAll"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path fill="currentColor" d="m18.567 8.309-6.25-6.25a.625.625 0 0 0-1.067.44v3.153c-2.027.174-4.265 1.166-6.106 2.728-2.217 1.88-3.598 4.305-3.888 6.825a.937.937 0 0 0 1.616.749c.86-.915 3.917-3.808 8.378-4.063V15a.624.624 0 0 0 1.067.441l6.25-6.25a.625.625 0 0 0 0-.882M12.5 13.49V11.25a.625.625 0 0 0-.625-.625c-2.194 0-4.33.573-6.35 1.703A15.3 15.3 0 0 0 2.666 14.4c.453-1.863 1.595-3.634 3.285-5.067 1.814-1.539 4.028-2.458 5.923-2.458a.625.625 0 0 0 .625-.625V4.01l4.741 4.74z"/>
          </svg>
          全部恢复
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-solid-danger"
          :disabled="!trash.length || busy"
          @click="openConfirm('empty', [])"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
          清空回收站
        </button>
      </div>
    </div>

    <p v-if="error" class="trash-error" role="alert">{{ error }}</p>

    <TrashTable />

    <TrashConfirmDialog />
  </div>
</template>