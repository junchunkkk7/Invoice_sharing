<script setup lang="ts">
import { reactive, ref } from 'vue'
import '../styles/register.css'

const form = reactive({ username: '', display_name: '', password: '', password2: '' })
const errorMessage = ref('')
const successMessage = ref('')
const submitting = ref(false)
const registered = ref(false)

async function handleRegister() {
  if (submitting.value) return
  errorMessage.value = ''
  successMessage.value = ''
  if (form.password !== form.password2) {
    errorMessage.value = '两次输入的密码不一致。'
    return
  }
  submitting.value = true
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(form),
    })
    let payload: { error?: string; message?: string } = {}
    try {
      payload = await response.json()
    } catch {
      throw new Error('服务器返回了无法识别的响应')
    }
    if (!response.ok) {
      errorMessage.value = payload.error || `提交失败（HTTP ${response.status}）`
      return
    }
    successMessage.value = payload.message || '注册申请已提交，请等待管理员审批。'
    form.password = ''
    form.password2 = ''
    registered.value = true
  } catch {
    errorMessage.value = '无法连接服务器，请确认 Flask 服务已启动后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="register-page">
    <section class="brand-panel" aria-label="票夹发票共享平台介绍">
      <div class="brand"><span class="brand-logo" aria-hidden="true">票</span><div class="brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="brand-content"><div class="eyebrow">START YOUR INVOICE SHARING SPACE</div><h1>让每一张发票，<br><span>共享得更简单。</span></h1><p>创建你的发票共享账户。<br>与项目成员共享发票，协作整理与归档。</p></div>
      <div class="receipt" aria-hidden="true"><div class="receipt-head"><b>票夹</b><span>电子发票</span></div><small>项目共享</small><strong>协作清晰</strong><span class="receipt-status">✓ 随时共享发票</span></div>
      <div class="brand-footer">清晰可靠的发票共享协作平台</div>
    </section>
    <section class="form-panel"><div class="register-card">
      <h2>申请开通账号</h2><p class="register-intro">填写以下信息提交申请，管理员审批通过后即可登录。</p>
      <form v-if="!registered" action="/register" method="post" @submit.prevent="handleRegister">
        <div class="form-group"><label for="username">用户名</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" v-model.trim="form.username" type="text" name="username" placeholder="3–50 位，可用中文、字母、数字" autocomplete="username" minlength="3" maxlength="50" required :disabled="submitting"></div></div>
        <div class="form-group"><label for="display_name">显示姓名（可选）</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="display_name" v-model.trim="form.display_name" type="text" name="display_name" placeholder="不填则使用用户名" autocomplete="name" maxlength="100" :disabled="submitting"></div></div>
        <div class="form-group"><label for="password">密码</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password" v-model="form.password" type="password" name="password" placeholder="至少 6 个字符" autocomplete="new-password" minlength="6" maxlength="128" required :disabled="submitting"></div></div>
        <div class="form-group"><label for="password2">确认密码</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password2" v-model="form.password2" type="password" name="password2" placeholder="请再次输入密码" autocomplete="new-password" minlength="6" maxlength="128" required :disabled="submitting"></div></div>
        <p v-if="errorMessage" class="auth-message error" role="alert">{{ errorMessage }}</p>
        <input type="submit" :value="submitting ? '提交中…' : '提交注册申请'" :disabled="submitting">
      </form>
      <section v-else class="register-result" role="status">
        <div class="register-result-mark" aria-hidden="true">✓</div>
        <p>{{ successMessage }}</p>
        <RouterLink to="/">返回登录</RouterLink>
      </section>
      <div class="login-row">已经有账户？<RouterLink to="/">返回登录</RouterLink></div>
    </div></section>
  </main>
</template>
