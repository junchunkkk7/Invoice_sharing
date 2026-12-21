<!-- 上传进度与底部操作组件：展示识别完成统计、继续添加按钮和自动去重开关。 -->
<script setup lang="ts">
import { useUploadContext } from './useUpload'

const {
  uploadPhase,
  uploadTotal,
  finishedCount,
  successCount,
  failedCount,
  openFilePicker,
  uploadDedupe,
} = useUploadContext()
</script>

<template>
  <div id="uploadDoneSummary" class="upload-done-summary" :hidden="uploadPhase !== 'done'">
    <p>识别完成，共 <b id="uploadDoneTotal">{{ uploadTotal }}</b> 个文件</p>
    <dl>
      <div><dt>进度</dt><dd id="uploadDoneProgress" class="is-accent">{{ finishedCount }}/{{ uploadTotal }}</dd></div>
      <div><dt>成功</dt><dd id="uploadDoneSuccess" class="is-success">{{ successCount }}</dd></div>
      <div><dt>失败</dt><dd id="uploadDoneFail" class="is-fail">{{ failedCount }}</dd></div>
    </dl>
  </div>
  <div id="uploadPanelFoot" class="upload-panel-foot">
    <span id="uploadFileCountText" class="upload-upload-count" :class="{ 'is-busy': uploadPhase === 'recognizing' }">
      <template v-if="uploadPhase === 'recognizing'">正在识别 <b>{{ finishedCount }}/{{ uploadTotal }}</b></template>
      <template v-else>文件上传完成 <b>{{ uploadTotal }}</b></template>
    </span>
    <button
      id="uploadAddMore"
      class="upload-add-more"
      type="button"
      :disabled="uploadPhase !== 'files'"
      @click="openFilePicker"
    >
      继续添加
    </button>
    <label class="upload-dedupe" title="开启后自动跳过同名文件">
      <span>自动去重</span>
      <span class="upload-info-icon" aria-hidden="true">!</span>
      <input id="uploadDedupe" v-model="uploadDedupe" type="checkbox" role="switch" aria-label="自动去重">
      <span class="upload-switch" aria-hidden="true"></span>
    </label>
  </div>
</template>