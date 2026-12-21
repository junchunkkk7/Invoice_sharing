<!-- 发票库批量操作栏组件：展示已选数量、共享/导出/合并/重命名/分类/更多菜单和取消选择操作。 -->
<script setup lang="ts">
import type { UserInvoice } from '@/api/invoices'
import { useLibraryContext } from './useLibrary'

defineEmits<{ share: [rows: UserInvoice[]] }>()

const {
  selection,
  busy,
  workspace,
  shareable,
  exportSelected,
  mergeSelected,
  openRename,
  categoryMode,
  toggleBatchCategory,
  moreWrap,
  moreOpen,
  toggleMore,
  moreMenuStyle,
  moveOpen,
  batch,
  openDelete,
  verifySelected,
  select,
} = useLibraryContext()
</script>

<template>
  <div v-if="selection.size" id="selectionActions" class="il-batch">
    <span class="il-batch-status">已选 <b>{{ selection.size }}</b> 张</span>
    <div class="il-batch-actions" role="group" aria-label="已选发票批量操作">
      <button id="selectionClaim" class="il-batch-item" type="button" :disabled="busy" @click="workspace?.claim()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 7.8 12 11.6l3.5-3.8M12 11.6V17M8.8 12.6h6.4M8.8 15h6.4"/></svg><span>创建报销单</span>
      </button>
      <button v-if="shareable.length" id="selectionShare" class="il-batch-item accent" type="button" :disabled="busy" @click="$emit('share', shareable)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.8" r="2.6"/><circle cx="17.5" cy="18.2" r="2.6"/><path d="m8.3 10.8 6.7-3.7M8.3 13.2l6.7 3.7"/></svg><span>共享发票（{{ shareable.length }}）</span>
      </button>
      <button id="selectionExport" class="il-batch-item" type="button" :disabled="busy" @click="exportSelected">
        <svg class="batch-icon-excel" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h9.2L19 8.3V20a.5.5 0 0 1-.5.5h-13A.5.5 0 0 1 5 20z" fill="currentColor" stroke="none"/><path d="M14.2 3.5v4.8H19" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M8 11h8M8 14h8M8 17h8M12 10v7.5" stroke="#fff" stroke-width="1.3"/></svg><span>导出excel</span>
      </button>
      <button id="selectionMerge" class="il-batch-item" type="button" :disabled="busy" @click="mergeSelected">
        <svg class="batch-icon-pdf" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5A2 2 0 0 1 7 3.5h7.3L19 8.2V20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="currentColor" stroke="none"/><path d="M14.3 3.5v4.7H19" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M8.4 16.6c2-.8 3.7-4.1 4.7-5.8.8 1.5 1.2 4.4.4 5.9M8.8 14.7c2.4-.2 5.6-.8 6.9-1.4" fill="none" stroke="#fff" stroke-width="1.35"/></svg><span>合并发票</span>
      </button>
      <button id="selectionRename" class="il-batch-item" type="button" :disabled="busy" @click="openRename">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 3.5h9l5 5V20a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14.5 3.5V9h5"/><path d="m9.4 16.7 5.3-5.3 1.8 1.8-5.3 5.3-2.4.5z"/></svg><span>批量重命名</span>
      </button>
      <button id="selectionCategory" class="il-batch-item" type="button" :disabled="busy" :aria-expanded="categoryMode === 'batch'" aria-controls="il-category-picker" @click="toggleBatchCategory">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 4.2 7.2H7.8z"/><circle cx="8" cy="16.5" r="3.2"/><rect x="13.5" y="13.3" width="6.2" height="6.2" rx="1"/></svg><span>修改分类</span>
      </button>
      <div ref="moreWrap" class="il-more-wrap">
        <button id="selectionMore" class="il-batch-item" type="button" :disabled="busy" aria-haspopup="menu" :aria-expanded="moreOpen" @click="toggleMore">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/></svg><span>更多功能</span>
        </button>
        <div v-if="moreOpen" id="selectionMoreMenu" class="il-more-menu" role="menu" :style="moreMenuStyle">
          <button type="button" role="menuitem" aria-haspopup="true" :aria-expanded="moveOpen" @click="moveOpen = !moveOpen">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M9 14h7m-2.5-2.5L16 14l-2.5 2.5"/></svg><span>移动到</span><svg class="il-more-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg>
          </button>
          <div v-if="moveOpen" class="il-more-folders" role="group" aria-label="选择目标文件夹">
            <button v-for="folder in workspace?.folders || []" :key="folder.id" type="button" @click="batch(folder.id)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>{{ folder.name }}
            </button>
            <span v-if="!workspace?.folders?.length">暂无自定义文件夹</span>
          </div>
          <button type="button" role="menuitem" @click="openDelete">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v5.5M14 11v5.5"/></svg><span>删除发票</span>
          </button>
          <button type="button" role="menuitem" @click="verifySelected">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 19 6v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z"/><path d="m8.7 12 2.2 2.2 4.4-4.6"/></svg><span>发票查验</span>
          </button>
        </div>
      </div>
      <button id="selectionCancel" class="il-batch-item cancel" type="button" :disabled="busy" @click="select([])">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6"/></svg><span>取消选择</span>
      </button>
    </div>
  </div>
</template>