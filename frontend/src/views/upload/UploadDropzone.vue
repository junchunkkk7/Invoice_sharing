<!-- 上传拖拽区域组件：展示支持格式与大小限制，并处理点击选文件、拖拽悬停和释放事件。 -->
<script setup lang="ts">
import { useUploadContext } from './useUpload'

const { dropzone, openFilePicker } = useUploadContext()
</script>

<template>
  <div
    id="dropzone"
    ref="dropzone"
    class="dropzone upload-dropzone"
    role="button"
    tabindex="0"
    aria-label="选择或拖放发票文件"
    @click="openFilePicker"
    @keydown.enter.prevent="openFilePicker"
    @keydown.space.prevent="openFilePicker"
  >
    <span class="upload-doc-icon" aria-hidden="true">
      <svg viewBox="0 0 64 72" fill="none">
        <path d="M10 3h30l14 14v46a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6Z" fill="#ff6734"/>
        <path d="M40 3l14 14H44a4 4 0 0 1-4-4V3Z" fill="#ff9a73"/>
        <path d="M25 35v18M16 44h18" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      </svg>
    </span>
    <strong><span class="upload-accent">点击</span>或<span class="upload-accent">拖拽</span>文件至此区域</strong>
    <small>支持 PDF、OFD、XML、PNG、JPG、TIFF 等格式</small>
    <small>单个文件大小不超过 10M</small>
  </div>
</template>