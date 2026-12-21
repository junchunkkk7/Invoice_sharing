<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { invoiceApi, type Folder } from '@/api/invoices'
import { folderIconOptions, folderIconSvg } from '@/utils/workspaceIcons'

type DialogMode = 'form' | 'settings'

const props = defineProps<{
  folder: Folder | null
  mode: DialogMode
  folders: Folder[]
}>()

const emit = defineEmits<{
  close: []
  rename: [folder: Folder]
  saved: [folder: Folder, editing: boolean]
  deleted: [id: string]
  toast: [message: string]
}>()

const name = ref(props.folder?.name ?? '')
const selectedIcon = ref(props.folder?.icon && folderIconOptions.includes(props.folder.icon as typeof folderIconOptions[number])
  ? props.folder.icon
  : 'folder')
const saving = ref(false)
const nameInput = ref<HTMLInputElement | null>(null)

const title = computed(() => (props.folder ? '编辑文件夹' : '添加发票夹'))
const confirmDisabled = computed(() => !name.value.trim() || saving.value)

watch(
  () => [props.folder?.id, props.folder?.name, props.folder?.icon, props.mode] as const,
  () => {
    name.value = props.folder?.name ?? ''
    selectedIcon.value = props.folder?.icon && folderIconOptions.includes(props.folder.icon as typeof folderIconOptions[number])
      ? props.folder.icon
      : 'folder'
    if (props.mode === 'form') void nextTick(() => nameInput.value?.focus())
  },
  { immediate: true },
)

function close() {
  if (saving.value) return
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !saving.value) {
    event.preventDefault()
    close()
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

async function submit() {
  if (saving.value) return
  const clean = name.value.trim()
  if (!clean) {
    nameInput.value?.focus()
    return
  }
  if (
    props.folders.some(
      (item) =>
        item.id !== props.folder?.id &&
        item.name.toLocaleLowerCase() === clean.toLocaleLowerCase(),
    )
  ) {
    emit('toast', '已有同名文件夹，请换一个名称')
    nameInput.value?.focus()
    return
  }
  saving.value = true
  try {
    const result = await invoiceApi.saveFolder(clean, selectedIcon.value, props.folder?.id)
    emit('saved', result.folder, Boolean(props.folder))
  } catch (error) {
    emit('toast', (error as Error).message)
  } finally {
    saving.value = false
  }
}

async function removeFolder() {
  const folder = props.folder
  if (!folder) return
  if (!window.confirm('删除此文件夹？其中的发票仍会保留在全部发票中。')) return
  saving.value = true
  try {
    await invoiceApi.deleteFolder(folder.id)
    emit('deleted', folder.id)
  } catch (error) {
    emit('toast', (error as Error).message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div
    id="folderModalBackdrop"
    class="modal-backdrop"
    :class="{
      open: true,
      'folder-modal': true,
      'folder-compact': mode === 'settings',
    }"
    @click.self="close"
  >
    <section class="modal" role="dialog" aria-modal="true" aria-label="文件夹操作对话框">
      <button class="modal-close" type="button" aria-label="关闭弹窗" :disabled="saving" @click="close">×</button>

      <div v-if="mode === 'settings' && folder" class="folder-settings">
        <h2>{{ folder.name }}</h2>
        <p>管理这个文件夹及其中的发票。</p>
        <div class="folder-settings-actions">
          <button type="button" class="secondary" id="renameFolder" :disabled="saving" @click="emit('rename', folder)">
            重命名或更换图标
          </button>
          <button type="button" class="secondary folder-delete" id="deleteFolder" :disabled="saving" @click="removeFolder">
            删除文件夹
          </button>
        </div>
      </div>

      <form v-else class="folder-dialog" id="folderForm" @submit.prevent="submit">
        <h2>{{ title }}</h2>
        <label class="folder-name-label" for="folderName">文件夹名称</label>
        <input
          id="folderName"
          ref="nameInput"
          v-model="name"
          name="folderName"
          maxlength="60"
          required
          autocomplete="off"
          placeholder="请输入发票夹名称"
        >
        <div class="folder-icon-label">文件夹图标</div>
        <div class="folder-icon-grid" id="folderIconGrid" role="group" aria-label="选择文件夹图标">
          <button
            v-for="icon in folderIconOptions"
            :key="icon"
            type="button"
            class="folder-icon-option"
            :class="{ selected: selectedIcon === icon }"
            :data-folder-icon-choice="icon"
            :aria-label="icon"
            :aria-pressed="selectedIcon === icon"
            @click="selectedIcon = icon"
            v-html="folderIconSvg(icon)"
          ></button>
        </div>
        <div class="modal-actions">
          <button type="button" class="secondary" id="folderCancel" :disabled="saving" @click="close">取消</button>
          <button type="submit" class="primary" id="folderConfirm" :disabled="confirmDisabled">
            {{ saving ? '保存中…' : '确认' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>