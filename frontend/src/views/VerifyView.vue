<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import emptyVerifySvg from '../assets/empty-verify.svg?raw'
import { invoiceApi, type VerificationRecord, type VerificationResult } from '../api/invoices'

type HelpKind = 'guide' | 'result'

const RESULT_LABEL: Record<VerificationResult, string> = {
  matched: '与票夹一致',
  mismatch: '与票夹不一致',
  not_found: '票夹未找到',
}

const form = reactive({
  number: '',
  code: '',
  date: '',
  amount: '',
  codeTail: '',
})
const resultText = ref('')
const resultKind = ref('')
const submitting = ref(false)
const records = ref<VerificationRecord[]>([])
const helpKind = ref<HelpKind | null>(null)
const helpDialog = ref<HTMLDialogElement | null>(null)

function notify(message: string) {
  window.dispatchEvent(new CustomEvent('workspace:toast', { detail: message }))
}

function openHelp(kind: HelpKind) {
  helpKind.value = kind
  helpDialog.value?.showModal()
}

function closeHelp() {
  if (helpDialog.value?.open) helpDialog.value.close()
  helpKind.value = null
}

async function loadRecords() {
  try {
    records.value = (await invoiceApi.verifyRecords()).records
  } catch {
    records.value = []
  }
}

async function submitVerify() {
  if (!form.number.trim() || !/^[0-9]{8}$/.test(form.date.trim())) {
    resultText.value = '请填写发票号码和 8 位开票日期（YYYYMMDD）后再查验。'
    resultKind.value = 'is-warning'
    notify('请补充必填信息')
    return
  }
  if (submitting.value) return
  submitting.value = true
  try {
    const response = await invoiceApi.verifyLookup({
      invoice_number: form.number,
      invoice_code: form.code,
      invoice_date: form.date,
      amount: form.amount,
      check_code: form.codeTail,
    })
    if (response.result === 'matched') {
      resultText.value = '本地比对一致：票夹中有同票号发票，开票日期与金额相符。结果仅与本人票夹比对，不代表官方查验结论。'
      resultKind.value = 'is-demo'
    } else if (response.result === 'mismatch') {
      resultText.value = '本地比对不一致：' + response.issues.join('；') + '。结果仅与本人票夹比对，不代表官方查验结论。'
      resultKind.value = 'is-warning'
    } else {
      resultText.value = '本地比对未找到：本人票夹中没有该发票号码，无法比对。结果不代表发票真伪。'
      resultKind.value = 'is-warning'
    }
    notify('已保存本次本地比对记录')
    await loadRecords()
  } catch (error) {
    resultText.value = error instanceof Error ? error.message : '查验请求失败，请稍后重试'
    resultKind.value = 'is-warning'
    notify('查验未完成')
  } finally {
    submitting.value = false
  }
}

function resetVerify() {
  form.number = ''
  form.code = ''
  form.date = ''
  form.amount = ''
  form.codeTail = ''
  resultText.value = ''
  resultKind.value = ''
}

onMounted(loadRecords)
</script>

<template>
  <div class="verify-shell">
    <section class="vv-left" aria-label="发票信息">
      <header class="vv-head">
        <h1>发票信息</h1>
        <div class="vv-head-right">
          <button
            type="button"
            class="vv-demo-pill"
            title="本页仅提供本地模拟查验，不连接税务平台"
            @click="openHelp('guide')"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M8 1.5 13.2 3.6v3.6c0 3.3-2.2 5.6-5.2 6.7-3-1.1-5.2-3.4-5.2-6.7V3.6L8 1.5Z" fill="url(#vvPillGradient)"/>
              <path d="m5.7 7.8 1.6 1.6 3.1-3.3" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
              <defs>
                <linearGradient id="vvPillGradient" x1="2.8" x2="13.2" y1="1.5" y2="13.9" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#FBA47F"/><stop offset="1" stop-color="#DF6B00"/>
                </linearGradient>
              </defs>
            </svg>
            <span>本地演示</span>
          </button>
          <p class="vv-quota">每日每张限查验: <span>5 次</span></p>
        </div>
      </header>

      <div class="vv-actions">
        <button
          type="button"
          class="vv-action-btn"
          id="scanInvoice"
          @click="notify('本地演示未连接摄像头，扫码查验暂不可用')"
        >
          <svg class="ico-scan" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M3.6 8.4V6.6a3 3 0 0 1 3-3h1.8"/>
            <path d="M15.6 3.6h1.8a3 3 0 0 1 3 3v1.8"/>
            <path d="M20.4 15.6v1.8a3 3 0 0 1-3 3h-1.8"/>
            <path d="M8.4 20.4H6.6a3 3 0 0 1-3-3v-1.8"/>
            <path d="M7 12h10"/>
          </svg>
          <span>扫码查验</span>
        </button>
        <div class="vv-action-links">
          <button type="button" class="vv-action-btn" @click="openHelp('guide')">
            <svg class="ico-guide" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 6.6C10.4 5.2 8.3 4.5 5.8 4.5H4.6A1.8 1.8 0 0 0 2.8 6.3v9.1a1.8 1.8 0 0 0 1.8 1.8h1.2c2.5 0 4.6.7 6.2 2.1 1.6-1.4 3.7-2.1 6.2-2.1h1.2a1.8 1.8 0 0 0 1.8-1.8V6.3a1.8 1.8 0 0 0-1.8-1.8h-1.2c-2.5 0-4.6.7-6.2 2.1z"/>
              <path d="M12 6.6v12.7"/>
            </svg>
            <span>发票查验说明</span>
          </button>
          <button type="button" class="vv-action-btn" @click="openHelp('result')">
            <svg class="ico-result" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5"/>
              <path d="M12 7.4V12l3.1 1.9"/>
            </svg>
            <span>查验结果说明</span>
          </button>
        </div>
      </div>

      <div class="vv-desc" id="verify-notes">
        <div class="vv-desc-main">
          <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
            <path d="M6.001.667a5.333 5.333 0 1 0 0 10.666 5.333 5.333 0 0 0 0-10.666m0 8.952a.429.429 0 1 1 0-.857.429.429 0 0 1 0 .857m.617-6.57L6.43 7.475a.429.429 0 1 1-.857 0l-.189-4.428L5.382 3a.62.62 0 1 1 1.236.048"/>
          </svg>
          <span>支持增值税专用发票、增值税普通发票（折叠票）、增值税普通发票（卷票）、增值税电子普通发票（含收费公路通行费增值税电子普通发票）、机动车销售统一发票、二手车销售统一发票、铁路电子客票、航空运输电子客票行程单等类型。</span>
        </div>
        <ul>
          <li>当日开具发票当日可查询。</li>
          <li>每份发票每日最多可查询 5 次。</li>
          <li>可查询近 5 年内开具的发票。</li>
          <li>本地查验只与本人票夹中的同票号发票比对，不连接税务平台，不判断发票真伪。</li>
        </ul>
      </div>

      <form id="verificationForm" class="vv-form" novalidate @submit.prevent="submitVerify" @reset.prevent="resetVerify">
        <div class="vv-field">
          <label class="vv-label is-required" for="verifyNumber">发票号码</label>
          <input
            id="verifyNumber"
            v-model.trim="form.number"
            class="vv-input"
            name="invoiceNumber"
            inputmode="numeric"
            maxlength="30"
            autocomplete="off"
            placeholder="发票右上角的数字"
            required
          >
        </div>
        <div class="vv-field">
          <label class="vv-label" for="verifyCode">
            发票代码
            <span class="vv-tip" title="全电票可不填写" aria-label="全电票可不填写">
              <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.4" stroke="currentColor" stroke-width="1.1"/>
                <path d="M7 6.3v3.1M7 4.5h.01" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
            </span>
          </label>
          <input
            id="verifyCode"
            v-model.trim="form.code"
            class="vv-input"
            name="invoiceCode"
            inputmode="numeric"
            maxlength="20"
            autocomplete="off"
            placeholder="发票右上角的数字，全电票可不填"
          >
        </div>
        <div class="vv-field">
          <label class="vv-label is-required" for="verifyDate">开票日期</label>
          <div class="vv-date-wrap">
            <input
              id="verifyDate"
              v-model.trim="form.date"
              class="vv-input"
              name="invoiceDate"
              inputmode="numeric"
              maxlength="8"
              autocomplete="off"
              placeholder="YYYYMMDD，如20241001"
              required
            >
            <span class="vv-date-icon" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="3" width="12" height="11" rx="1.6"/><path d="M5 1.8v2.6M11 1.8v2.6M2 6.2h12"/>
              </svg>
            </span>
          </div>
        </div>
        <div class="vv-field">
          <label class="vv-label" for="verifyAmount">
            开具金额
            <span class="vv-tip" title="按发票票面填写" aria-label="按发票票面填写">
              <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.4" stroke="currentColor" stroke-width="1.1"/>
                <path d="M7 6.3v3.1M7 4.5h.01" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
            </span>
          </label>
          <input
            id="verifyAmount"
            v-model.trim="form.amount"
            class="vv-input"
            name="amount"
            inputmode="decimal"
            autocomplete="off"
            placeholder="总金额（不输入¥等符号）"
          >
        </div>
        <div class="vv-field">
          <label class="vv-label" for="verifyCodeTail">
            检验码(后6位)
            <span class="vv-tip" title="部分发票类型需要填写" aria-label="部分发票类型需要填写">
              <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.4" stroke="currentColor" stroke-width="1.1"/>
                <path d="M7 6.3v3.1M7 4.5h.01" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
            </span>
          </label>
          <input
            id="verifyCodeTail"
            v-model.trim="form.codeTail"
            class="vv-input"
            name="checkCode"
            inputmode="numeric"
            maxlength="6"
            autocomplete="off"
            placeholder="请输入校验码后6位或5位"
          >
        </div>
        <div class="vv-submit-row">
          <button type="submit" class="vv-submit" id="verifyBtn" :disabled="submitting">
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M10 2.2 16 4.5v4.3c0 4-2.7 6.9-6 8.3-3.3-1.4-6-4.3-6-8.3V4.5L10 2.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="m7.2 9.8 2 2 3.6-3.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>{{ submitting ? '查验中…' : '查验' }}</span>
          </button>
          <button type="reset" class="vv-reset" id="verifyReset">重置</button>
        </div>
      </form>

      <p v-if="resultText" id="verifyResult" class="vv-result-note" :class="resultKind" role="status" aria-live="polite">{{ resultText }}</p>
    </section>

    <section class="vv-right" aria-label="查验记录">
      <header class="vv-right-head">
        <span class="vv-right-title">查验记录</span>
        <button type="button" class="vv-more" aria-label="更多操作" title="暂无更多操作" @click="notify('暂无查验记录')">
          <svg viewBox="64 64 896 896" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M176 511a56 56 0 10112 0 56 56 0 10-112 0zm280 0a56 56 0 10112 0 56 56 0 10-112 0zm280 0a56 56 0 10112 0 56 56 0 10-112 0z"/>
          </svg>
        </button>
      </header>
      <div class="vv-right-body" :class="{ 'has-records': records.length > 0 }">
        <ul v-if="records.length" id="verify-results" class="vv-records">
          <li v-for="record in records" :key="record.id" class="vv-record">
            <div class="vv-record-head">
              <span class="vv-record-number">{{ record.invoice_number }}</span>
              <span class="vv-record-tag" :class="'is-' + record.result">{{ RESULT_LABEL[record.result] }}</span>
            </div>
            <p class="vv-record-meta">
              开票日期 {{ record.invoice_date }} · 金额 <span class="vv-record-amount">{{ record.amount === null ? '未填写' : '¥' + record.amount.toFixed(2) }}</span>
            </p>
            <p v-if="record.issues.length" class="vv-record-issues">{{ record.issues.join('；') }}</p>
            <p class="vv-record-time">{{ record.created_at }}</p>
          </li>
        </ul>
        <div v-else id="verify-results" class="vv-empty">
          <span class="vv-empty-art" aria-hidden="true" v-html="emptyVerifySvg"></span>
          <p>查验功能可对发票真伪、是否红冲进行查验</p>
        </div>
      </div>
    </section>

    <dialog ref="helpDialog" class="vv-dialog" aria-labelledby="vvHelpTitle" @close="helpKind = null" @cancel.prevent="closeHelp">
      <template v-if="helpKind">
        <h2 id="vvHelpTitle">{{ helpKind === 'guide' ? '发票查验说明' : '查验结果说明' }}</h2>
        <template v-if="helpKind === 'guide'">
          <p>本页只在本地校验表单并与本人票夹比对，不连接税务机关或电子发票服务平台，也不提供真实发票查验服务。</p>
          <ul>
            <li>支持增值税专用发票、增值税普通发票、增值税电子普通发票、机动车销售统一发票、铁路电子客票、航空运输电子客票行程单等常见类型。</li>
            <li>参考规则：当日开具发票当日可查询，每份发票每日最多可查询 5 次，可查询近 5 年内开具的发票。</li>
            <li>真实业务请通过税务机关认可渠道核验，并以官方平台结果为准。</li>
          </ul>
        </template>
        <template v-else>
          <p>提交后只会把表单与本人票夹中的同票号发票比对，并保存一条本地查验记录，不会连接税务平台，也不会给出“查验通过”或发票真伪的判断。</p>
          <ul>
            <li>“与票夹一致”只表示票号、开票日期和金额与本人已录入的发票相符，不代表任何官方查验结论。</li>
            <li>如对发票真伪、红冲状态有疑问，请核对发票原件并通过税务机关认可渠道核验。</li>
          </ul>
        </template>
        <div class="vv-dialog-actions">
          <button type="button" class="vv-dialog-close" @click="closeHelp">知道了</button>
        </div>
      </template>
    </dialog>
  </div>
</template>