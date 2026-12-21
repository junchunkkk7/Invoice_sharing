<!-- 上传核对弹窗组件：展示原件预览、OCR 校对表单、原始文字、保存与重新识别操作。 -->
<script setup lang="ts">
import { INVOICE_KINDS, METADATA_FIELDS, useUploadContext } from './useUpload'

const {
  modalSection,
  modalClose,
  review,
  reviewNotice,
  reviewForm,
  reviewCategoryOptions,
  saving,
  retrying,
  rawText,
  closeReviewItem,
  retryRecognition,
  saveReview,
} = useUploadContext()
</script>

<template>
  <div
    id="modalBackdrop"
    class="modal-backdrop"
    :class="{ open: !!review }"
    @click.self="closeReviewItem"
  >
    <section
      v-if="review"
      ref="modalSection"
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-label="操作对话框"
    >
      <button
        id="modalClose"
        ref="modalClose"
        class="modal-close"
        type="button"
        :disabled="saving"
        @click="closeReviewItem"
      >
        ×
      </button>
      <div id="modalContent">
        <h2>核对发票信息 <small style="color:#9aa1a4;font-size:13px">{{ review.index + 1 }}/{{ review.items.length }}</small></h2>
        <div class="steps">
          <span class="step">1 上传文件</span>
          <span class="step current">2 OCR 识别与校对</span>
          <span class="step">3 保存到发票夹</span>
        </div>
        <p v-if="review.recognition" class="upload-hint">{{ reviewNotice }}</p>
        <p v-else class="field-error" role="status">{{ reviewNotice }}</p>
        <div class="review-layout">
          <div class="preview">
            <div v-if="review.previewKind === 'pdf'" class="review-document">
              <iframe class="review-pdf" :src="review.url" title="PDF 发票原件"></iframe>
              <a class="review-download" :href="review.url" :download="review.file.name">下载原件</a>
            </div>
            <img v-else-if="review.previewKind === 'image'" :src="review.url" alt="发票预览">
            <div v-else class="review-document">
              <p class="review-file-name">{{ review.file.name }}</p>
              <a class="review-download" :href="review.url" :download="review.file.name">下载原件</a>
            </div>
          </div>
          <form id="reviewForm" class="review-form" @submit.prevent>
            <label>开票日期<input v-model="reviewForm.date" name="date" type="date" required></label>
            <label>发票金额（元）<input v-model="reviewForm.amount" name="amount" type="number" step="0.01" min="0.01" max="999999999.99" required></label>
            <label>销售方<input v-model="reviewForm.seller" name="seller" maxlength="120" required></label>
            <label>购买方<input v-model="reviewForm.buyer" name="buyer" maxlength="120"></label>
            <label>货物/服务<input v-model="reviewForm.goods" name="goods" maxlength="160"></label>
            <label>分类
              <select v-model="reviewForm.category" name="category">
                <option v-for="category in reviewCategoryOptions" :key="category" :value="category">{{ category }}</option>
              </select>
            </label>
            <label>发票类型
              <select v-model="reviewForm.invoice_type" name="invoice_type">
                <option v-for="kind in INVOICE_KINDS" :key="kind" :value="kind">{{ kind || '未识别' }}</option>
              </select>
            </label>
            <details>
              <summary>更多票面信息</summary>
              <label v-for="[key, label, limit] in METADATA_FIELDS" :key="key">
                {{ label }}<input v-model="reviewForm[key]" :name="key" :maxlength="limit">
              </label>
            </details>
          </form>
        </div>
        <details style="margin-top:14px;color:#929ba0">
          <summary>查看提取的原始文字</summary>
          <pre style="white-space:pre-wrap;max-height:220px;overflow:auto">{{ rawText }}</pre>
        </details>
        <div class="modal-actions">
          <button id="cancelReview" class="secondary" type="button" :disabled="saving" @click="closeReviewItem">取消</button>
          <button
            v-if="review.outdatedServer"
            id="retryRecognition"
            class="primary"
            type="button"
            :disabled="retrying"
            @click="retryRecognition"
          >
            {{ retrying ? '正在识别…' : '重新识别' }}
          </button>
          <button v-else id="saveReview" class="primary orange-btn" type="button" :disabled="saving" @click="saveReview">
            {{ saving ? '正在保存…' : '确认保存到个人发票夹' }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>