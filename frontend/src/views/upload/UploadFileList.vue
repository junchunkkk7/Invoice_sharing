<!-- 上传文件列表组件：展示文件列表与失败文件标签页、单个文件状态和移除按钮。 -->
<script setup lang="ts">
import { useUploadContext } from './useUpload'

const {
  uploadTab,
  uploadPhase,
  uploadTotal,
  failedCount,
  visibleQueue,
  itemOrder,
  statusClass,
  statusText,
  removeFile,
} = useUploadContext()
</script>

<template>
  <div id="uploadFilesView" class="upload-files-view">
    <div class="upload-tabs" role="tablist" aria-label="上传文件状态">
      <button
        id="uploadTabFiles"
        class="upload-tab"
        :class="{ 'is-active': uploadTab === 'files' }"
        data-upload-tab="files"
        type="button"
        role="tab"
        :aria-selected="uploadTab === 'files'"
        @click="uploadTab = 'files'"
      >
        文件列表<span id="uploadCountBadge" class="upload-tab-badge">{{ uploadTotal }}</span>
      </button>
      <button
        id="uploadTabFailed"
        class="upload-tab"
        :class="{ 'is-active': uploadTab === 'failed' }"
        data-upload-tab="failed"
        type="button"
        role="tab"
        :aria-selected="uploadTab === 'failed'"
        @click="uploadTab = 'failed'"
      >
        失败文件<span id="uploadFailBadge" class="upload-tab-badge upload-tab-badge-fail">{{ failedCount }}</span>
      </button>
    </div>
    <div id="fileList" class="file-list upload-file-list" aria-live="polite">
      <p v-if="uploadTab === 'failed' && !visibleQueue.length" class="upload-tab-empty">暂无失败文件</p>
      <div
        v-for="item in visibleQueue"
        :key="item.id"
        class="file-item"
        :data-file-id="item.id"
      >
        <span class="file-order">{{ itemOrder(item) }}.</span>
        <span class="file-name" :title="item.file.name">{{ item.file.name }}</span>
        <span
          class="file-status"
          :class="statusClass(item.status)"
          :title="item.status === 'error' && item.error ? item.error : undefined"
        >
          {{ statusText(item.status) }}
        </span>
        <button
          v-if="uploadPhase === 'files'"
          class="file-remove"
          type="button"
          :data-remove-file="item.id"
          :aria-label="`移除 ${item.file.name}`"
          @click="removeFile(item.id)"
        >
          ×
        </button>
      </div>
    </div>
  </div>
</template>