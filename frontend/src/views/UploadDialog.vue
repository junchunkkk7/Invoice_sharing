<!-- 上传弹窗入口组件：组织上传面板、拖拽区、文件列表、进度区、核对弹窗与文件输入框。 -->
<script setup lang="ts">
import { provide } from 'vue'

import UploadDropzone from './upload/UploadDropzone.vue'
import UploadFileList from './upload/UploadFileList.vue'
import UploadProgress from './upload/UploadProgress.vue'
import UploadReviewModal from './upload/UploadReviewModal.vue'
import { uploadKey, useUpload } from './upload/useUpload'
import type { UploadProps } from './upload/types'

const props = defineProps<UploadProps>()
const emit = defineEmits<{
  saved: [invoice: import('@/api/invoices').UserInvoice]
  completed: []
  toast: [message: string]
}>()

const state = useUpload(props, emit)
provide(uploadKey, state)

const {
  uploadOpen,
  uploadPhase,
  dragActive,
  uploadErrors,
  uploadTrigger,
  fileInput,
  startReviewButton,
  cancelHidden,
  startDisabled,
  startLabel,
  closeUploadModal,
  onFilePicked,
  onDragOver,
  onDragLeave,
  onDrop,
  openFilePicker,
  onStartReviewClick,
} = state

defineExpose({ open: state.open })
</script>

<template>
  <div
    id="uploadModalBackdrop"
    class="upload-modal-backdrop"
    :class="{ open: uploadOpen }"
    @click.self="closeUploadModal()"
  >
    <section
      id="uploadModal"
      class="upload-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uploadTitle"
      :data-phase="uploadPhase"
    >
      <header class="upload-head">
        <h2 id="uploadTitle">上传发票文件</h2>
        <button
          id="cancelUploadTop"
          class="upload-close"
          type="button"
          aria-label="关闭上传弹窗"
          @click="closeUploadModal()"
        >
          ×
        </button>
      </header>
      <div
        id="uploadPanel"
        class="upload-panel"
        :class="{ dragging: dragActive }"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
      >
        <UploadDropzone />
        <UploadFileList />
        <UploadProgress />
      </div>
      <p id="uploadError" class="field-error upload-field-error" role="alert" :hidden="!uploadErrors.length">
        {{ uploadErrors.join('；') }}
      </p>
      <footer class="upload-actions">
        <button id="cancelUpload" class="secondary" type="button" :hidden="cancelHidden" @click="closeUploadModal()">取消</button>
        <button
          id="startReview"
          ref="startReviewButton"
          class="primary"
          type="button"
          :disabled="startDisabled"
          @click="onStartReviewClick"
        >
          {{ startLabel }}
        </button>
      </footer>
    </section>
  </div>

  <UploadReviewModal />

  <input
    id="fileInput"
    ref="fileInput"
    type="file"
    accept=".pdf,.ofd,.xml,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp"
    multiple
    hidden
    @change="onFilePicked"
  >
</template>