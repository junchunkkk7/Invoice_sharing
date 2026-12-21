<!-- 管理员登录页：只调用 /api/admin/login，普通用户账号无法在此登录。 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import '../styles/login.css'
import '../styles/admin-login.css'

const router = useRouter()
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const submitError = ref('')

// 已登录管理员直接进入管理后台；网络异常时停留在登录页
async function redirectIfLoggedIn() {
  try {
    const response = await fetch('/api/admin/me', { credentials: 'same-origin' })
    if (response.ok) void router.replace('/admin')
  } catch {
    // 忽略网络异常，用户仍可手动提交登录表单
  }
}

async function handleSubmit() {
  if (submitting.value) return
  submitError.value = ''
  submitting.value = true
  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.value.trim(),
        password: password.value,
      }),
    })
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string
      error?: string
      redirect?: string
    }
    if (!response.ok) {
      submitError.value = payload.error || `登录失败（HTTP ${response.status}）`
      return
    }
    await router.replace(payload.redirect || '/admin')
  } catch {
    submitError.value = '网络异常，登录未完成，请稍后重试。'
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  void redirectIfLoggedIn()
})
</script>

<template>
  <main class="login-page admin-login-page">
    <section class="login-brand-panel" aria-label="票夹管理后台介绍">
      <div class="login-brand">
        <span class="login-brand-logo" aria-hidden="true">票</span>
        <div class="login-brand-name">票夹<small>INVOICE BOX</small></div>
      </div>
      <div class="login-brand-content">
        <div class="login-eyebrow">ADMIN CONSOLE · 管理后台</div>
        <h1>管理后台，<br><span>仅限管理员登录。</span></h1>
      </div>
      <div class="login-receipt admin-login-receipt" aria-hidden="true">
        <div class="login-receipt-head"><b>票夹</b><span>管理后台</span></div>
        <small>账号体系</small>
        <strong>独立隔离</strong>
        <span class="login-receipt-status">✓ 仅管理员可进入</span>
      </div>
      <div class="login-brand-footer">票夹 · 本地管理后台</div>
    </section>

    <section class="login-form-panel">
      <div class="login-card admin-login-card">
        <h2>管理员登录</h2>
        <form class="admin-login-form" @submit.prevent="handleSubmit">
          <div class="login-form-group">
            <label for="admin-username">用户名</label>
            <div class="login-input-wrap">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
              <input
                id="admin-username"
                v-model="username"
                type="text"
                name="username"
                placeholder="请输入用户名"
                autocomplete="username"
                autofocus
                required
              >
            </div>
          </div>
          <div class="login-form-group">
            <label for="admin-password">密码</label>
            <div class="login-input-wrap">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
              </svg>
              <input
                id="admin-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                class="has-suffix"
                name="password"
                placeholder="请输入密码"
                autocomplete="current-password"
                required
              >
              <button
                class="admin-login-eye"
                type="button"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                  <circle cx="12" cy="12" r="2.8" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                  <circle cx="12" cy="12" r="2.8" />
                  <path d="m4 4 16 16" />
                </svg>
              </button>
            </div>
          </div>
          <p v-if="submitError" class="admin-login-error" role="alert">{{ submitError }}</p>
          <button class="login-submit" type="submit" :disabled="submitting">
            <span v-if="submitting" class="admin-login-spinner" aria-hidden="true"></span>
            {{ submitting ? '正在登录' : '登录' }}
          </button>
        </form>
      </div>
    </section>
  </main>
</template>