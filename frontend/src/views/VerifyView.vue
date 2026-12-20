<script setup lang="ts">
import { reactive, ref } from 'vue'
import emptyVerifySvg from '../assets/empty-verify.svg?raw'

type HelpKind = 'guide' | 'result'

const form = reactive({
  number: '',
  code: '',
  date: '',
  amount: '',
  codeTail: '',
})
const resultText = ref('')
const resultKind = ref('')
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

function submitVerify() {
  if (!form.number.trim() || !/^[0-9]{8}$/.test(form.date.trim())) {
    resultText.value = '请填写发票号码和 8 位开票日期（YYYYMMDD）后查看模拟流程。'
    resultKind.value = 'is-warning'
    notify('请补充必填信息')
    return
  }
  resultText.value = '本地模拟已提交：未连接税务平台，无法判断发票真伪。'
  resultKind.value = 'is-demo'
  notify('仅完成界面演示，没有执行真实查验')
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
          <p class="vv-quota">可用模拟次数: <span>不限</span></p>
        </div>
      </header>

      <div class="vv-actions">
        <button
          type="button"
          class="vv-action-btn"
          id="scanInvoice"
          @click="notify('本地演示未连接摄像头，扫码查验暂不可用')"
        >
          <svg viewBox="0 0 14 13" width="16" height="16" fill="none" aria-hidden="true">
            <path fill="#FA541C" fill-rule="evenodd" d="M1.179 4.642a.463.463 0 0 1-.464-.464V1.857c0-.769.624-1.393 1.392-1.393h2.321a.463.463 0 1 1 0 .929h-2.32a.467.467 0 0 0-.465.464v2.32a.463.463 0 0 1-.464.465m11.607 2.321H.715a.463.463 0 1 1 0-.928h12.07a.463.463 0 1 1 0 .928m-1.391 5.573H8.607a.463.463 0 1 1 0-.929h2.785a.463.463 0 0 0 .464-.464v-2.32a.463.463 0 1 1 .929 0v2.32a1.393 1.393 0 0 1-1.39 1.393m-9.288 0h2.321a.463.463 0 1 0 0-.929h-2.32a.465.465 0 0 1-.465-.464v-2.32a.463.463 0 1 0-.928 0v2.32c0 .769.624 1.393 1.392 1.393m9.752-8.358a.463.463 0 1 0 .926 0V1.857c0-.769-.624-1.393-1.393-1.393H8.607a.463.463 0 1 0 0 .929h2.788c.257 0 .464.21.464.464z" clip-rule="evenodd"/>
          </svg>
          <span>扫码查验</span>
        </button>
        <div class="vv-action-links">
          <button type="button" class="vv-action-btn" @click="openHelp('guide')">
            <svg viewBox="0 0 17 16" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M1.5 2.6c2.4 0 4.4.4 6.5 1.5v9.4c-2.1-1.1-4.1-1.5-6.5-1.5V2.6Zm14 0c-2.4 0-4.4.4-6.5 1.5v9.4c2.1-1.1 4.1-1.5 6.5-1.5V2.6Z" fill="#1d1f23"/>
            </svg>
            <span>发票查验说明</span>
          </button>
          <button type="button" class="vv-action-btn" @click="openHelp('result')">
            <svg viewBox="0 0 17 16" width="16" height="16" fill="none" aria-hidden="true">
              <circle cx="8.5" cy="8" r="6.5" stroke="#1d1f23" stroke-width="1.2"/>
              <path d="M8.5 4.4V8l2.4 1.5" stroke="#1d1f23" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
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
          <li>本地演示不连接税务平台，不判断发票真伪。</li>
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
          <button type="submit" class="vv-submit" id="verifyBtn">
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M10 2.2 16 4.5v4.3c0 4-2.7 6.9-6 8.3-3.3-1.4-6-4.3-6-8.3V4.5L10 2.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="m7.2 9.8 2 2 3.6-3.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>查验</span>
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
      <div class="vv-right-body">
        <div id="verify-results" class="vv-empty">
          <span class="vv-empty-art" aria-hidden="true" v-html="emptyVerifySvg"></span>
          <p>查验功能可对发票真伪、是否红冲进行查验</p>
        </div>
      </div>
    </section>

    <dialog ref="helpDialog" class="vv-dialog" aria-labelledby="vvHelpTitle" @close="helpKind = null" @cancel.prevent="closeHelp">
      <template v-if="helpKind">
        <h2 id="vvHelpTitle">{{ helpKind === 'guide' ? '发票查验说明' : '查验结果说明' }}</h2>
        <template v-if="helpKind === 'guide'">
          <p>本页为本地演示界面，不连接税务机关或电子发票服务平台，也不提供真实发票查验服务。</p>
          <ul>
            <li>支持增值税专用发票、增值税普通发票、增值税电子普通发票、机动车销售统一发票、铁路电子客票、航空运输电子客票行程单等常见类型。</li>
            <li>参考规则：当日开具发票当日可查询，每份发票每日最多可查询 5 次，可查询近 5 年内开具的发票。</li>
            <li>真实业务请通过税务机关认可渠道核验，并以官方平台结果为准。</li>
          </ul>
        </template>
        <template v-else>
          <p>本页只演示表单填写和提交交互，不会执行真实查验，也不会给出“查验通过”或发票真伪的判断。</p>
          <ul>
            <li>提交成功后仅显示本地模拟提示，不代表任何官方查验结论。</li>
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