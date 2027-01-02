<!-- 注册审核状态查询：必须同时验证用户名和注册密码，不公开账号是否存在。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import '../styles/login.css'
import '../styles/register.css'
import '../styles/registration-status.css'

type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

interface RegistrationApplication {
  status: ApplicationStatus
  submitted_at: string | null
  reviewed_at: string | null
  review_reason: string | null
}

const route = useRoute()

const statusContent = {
  PENDING: {
    label: '审核中',
    title: '注册申请正在等待审核',
    description: '管理员尚未处理你的申请，请稍后再次查询。审核通过前暂时不能登录。',
  },
  APPROVED: {
    label: '已通过',
    title: '注册申请已通过审核',
    description: '你的账号已经开通，现在可以返回登录页进入票夹工作台。',
  },
  REJECTED: {
    label: '未通过',
    title: '注册申请未通过审核',
    description: '请查看下方审核说明。如有疑问，请联系管理员确认申请信息。',
  },
} as const

const initialUsername = typeof route.query.username === 'string' ? route.query.username : ''
const username = ref(initialUsername)
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const queryError = ref('')
const application = ref<RegistrationApplication | null>(null)
const showRegistrationNotice = ref(route.query.from === 'register')

const currentStatus = computed(() => application.value ? statusContent[application.value.status] : null)

function formatDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

async function handleSubmit() {
  if (submitting.value) return
  submitting.value = true
  queryError.value = ''
  showRegistrationNotice.value = false
  try {
    const response = await fetch('/api/auth/registration-status', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value.trim(), password: password.value }),
    })
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string
      application?: RegistrationApplication
    }
    if (!response.ok) {
      queryError.value = payload.error || `查询失败（HTTP ${response.status}）`
      return
    }
    if (!payload.application || !statusContent[payload.application.status]) {
      queryError.value = '服务器返回了无法识别的审核状态，请稍后重试。'
      return
    }
    application.value = payload.application
    // 查询成功后立即从表单状态中清除密码，结果页面不保存任何凭据。
    password.value = ''
  } catch {
    queryError.value = '网络异常，暂时无法查询，请稍后重试。'
  } finally {
    submitting.value = false
  }
}

function queryAgain() {
  application.value = null
  queryError.value = ''
  password.value = ''
}
</script>

<template>
  <main class="login-page registration-status-page">
    <section class="login-brand-panel" aria-label="票夹注册审核进度介绍">
      <div class="login-brand"><span class="login-brand-logo" aria-hidden="true">票</span><div class="login-brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="login-brand-content"><div class="login-eyebrow">TRACK YOUR APPLICATION</div><h1>每一步进度，<br><span>都清楚可见。</span></h1><p>使用注册时的用户名和密码验证身份。<br>随时了解申请是否已通过管理员审核。</p></div>
      <div class="login-receipt" aria-hidden="true"><div class="login-receipt-head"><b>票夹</b><span>注册申请</span></div><small>审核进度</small><strong>安全查询</strong><span class="login-receipt-status">✓ 凭据核验后可见</span></div>
      <div class="login-brand-footer">清晰可靠的发票共享协作平台</div>
    </section>

    <section class="login-form-panel"><div class="login-card">
      <template v-if="application && currentStatus">
        <div class="status-result" :class="`is-${application.status.toLowerCase()}`" role="status">
          <span class="status-badge">{{ currentStatus.label }}</span>
          <h2>{{ currentStatus.title }}</h2>
          <p>{{ currentStatus.description }}</p>
          <dl class="status-details">
            <div><dt>提交时间</dt><dd>{{ formatDate(application.submitted_at) }}</dd></div>
            <div><dt>审核时间</dt><dd>{{ formatDate(application.reviewed_at) }}</dd></div>
          </dl>
          <div v-if="application.status === 'REJECTED' && application.review_reason" class="status-review-reason">
            <b>审核说明</b>
            <p>{{ application.review_reason }}</p>
          </div>
        </div>
        <RouterLink v-if="application.status === 'APPROVED'" class="login-submit status-action" to="/">返回登录</RouterLink>
        <button class="login-submit status-query-again" type="button" @click="queryAgain">重新查询</button>
      </template>

      <template v-else>
        <h2>查询审核状态</h2>
        <p class="login-intro">输入注册时的用户名和密码，查看最近一次账号申请的处理结果。</p>
        <div v-if="showRegistrationNotice" class="register-success status-register-success" role="status">
          <b>申请已提交</b>
          <p>注册申请已进入待审核状态。请使用注册密码验证身份，查询最新处理结果。</p>
        </div>
        <p v-if="queryError" class="login-error" role="alert">{{ queryError }}</p>
        <form @submit.prevent="handleSubmit">
          <div class="login-form-group"><label for="status-username">用户名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="status-username" v-model="username" type="text" name="username" placeholder="请输入注册用户名" autocomplete="username" maxlength="45" required></div></div>
          <div class="login-form-group">
            <label for="status-password">注册密码</label>
            <div class="login-input-wrap has-toggle">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
              <input id="status-password" v-model="password" :type="showPassword ? 'text' : 'password'" name="password" placeholder="请输入注册时设置的密码" autocomplete="current-password" maxlength="64" required>
              <button class="login-pw-toggle" type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword">
                <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.8A16.9 16.9 0 0 0 2.5 12S6 18.5 12 18.5c1.1 0 2.1-.2 3-.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke-linecap="round"/></svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
            </div>
            <p class="register-hint">密码仅用于本次身份核验，不会保存在查询页面中</p>
          </div>
          <input class="login-submit" type="submit" :value="submitting ? '查询中…' : '查询审核状态'" :disabled="submitting">
        </form>
        <div class="login-register-row">
          <div>还没有提交申请？<RouterLink to="/register">前往注册</RouterLink></div>
          <div class="login-register-secondary">账号已开通？<RouterLink to="/">返回登录</RouterLink></div>
        </div>
      </template>
    </div></section>
  </main>
</template>
