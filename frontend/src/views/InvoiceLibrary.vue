<!-- 发票库入口组件：组合工具栏、发票列表、批量操作栏、分类选择器、批量弹窗和发票详情。 -->
<script setup lang="ts">
import { provide } from 'vue'
import type { UserInvoice } from '@/api/invoices'
import InvoiceDetail from './InvoiceDetail.vue'
import './invoice-library.css'
import LibraryBatchBar from './library/LibraryBatchBar.vue'
import LibraryCategoryPicker from './library/LibraryCategoryPicker.vue'
import LibraryDialogs from './library/LibraryDialogs.vue'
import LibraryList from './library/LibraryList.vue'
import LibraryToolbar from './library/LibraryToolbar.vue'
import type { LibraryProps } from './library/types'
import { libraryKey, useLibrary } from './library/useLibrary'

const props = defineProps<LibraryProps>()
const emit = defineEmits<{ share: [rows: UserInvoice[]]; manageCategories: [] }>()

const state = useLibrary(props, emit)
provide(libraryKey, state)

const { workspace, detail, categoryNames } = state

defineExpose({
  sync: state.sync,
  changed(message: string) {
    workspace.value?.toast(message)
    return workspace.value?.refresh()
  },
})
</script>

<template>
  <section class="il" aria-label="全部发票">
    <LibraryToolbar />
    <LibraryList />
    <LibraryBatchBar @share="emit('share', $event)" />
    <LibraryCategoryPicker @manage-categories="emit('manageCategories')" />
    <LibraryDialogs />
    <InvoiceDetail v-if="detail && workspace" :row="detail" :folders="workspace.folders" :categories="categoryNames"
      @close="detail = undefined" @changed="workspace.refresh()" />
  </section>
</template>