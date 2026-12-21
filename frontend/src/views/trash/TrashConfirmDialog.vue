<!-- 回收站确认弹窗组件：在彻底删除或清空回收站前展示确认文案和执行按钮。 -->
<script setup lang="ts">
import { useTrashContext } from './useTrash'

const { confirmDialog, confirmState, busy, closeConfirm, confirmDanger } = useTrashContext()
</script>

<template>
  <dialog
    ref="confirmDialog"
    class="trash-dialog"
    aria-labelledby="trashConfirmTitle"
    @close="confirmState = null"
    @cancel.prevent="closeConfirm"
  >
    <template v-if="confirmState">
      <div class="trash-dialog-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 8v5"/><circle cx="12" cy="16.5" r=".8" fill="currentColor" stroke="none"/><path d="M10.3 4.2 2.7 17.4A2 2 0 0 0 4.4 20.4h15.2a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"/>
        </svg>
      </div>
      <h2 id="trashConfirmTitle">{{ confirmState.kind === 'empty' ? '清空回收站' : '彻底删除发票' }}</h2>
      <p v-if="confirmState.kind === 'empty'">
        确定清空回收站中的全部 {{ confirmState.count }} 张发票吗？清空后无法恢复。
      </p>
      <p v-else>
        确定彻底删除选中的 {{ confirmState.count }} 张发票吗？删除后无法恢复。
      </p>
      <div class="trash-dialog-actions">
        <button type="button" class="trash-dialog-cancel" :disabled="busy" @click="closeConfirm">取消</button>
        <button type="button" class="trash-dialog-danger" :disabled="busy" @click="confirmDanger">
          {{ busy ? '处理中…' : (confirmState.kind === 'empty' ? '确认清空' : '确认彻底删除') }}
        </button>
      </div>
    </template>
  </dialog>
</template>