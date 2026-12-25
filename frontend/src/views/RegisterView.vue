<!-- 注册页：提交账号开通申请到 /api/auth/register，账号进入待审批状态，由管理员在 /admin 审批。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import '../styles/login.css'
import '../styles/register.css'

const router = useRouter()

// 表单字段：与后端 service.register_account 的校验规则保持一致
const username = ref('')
const displayName = ref('')
const email = ref('')
const reason = ref('')
const password = ref('')
const password2 = ref('')

// 交互状态：字段是否失焦、是否显示明文、是否正在提交及后端错误
const passwordTouched = ref(false)
const emailTouched = ref(false)
const confirmTouched = ref(false)
const showPassword = ref(false)
const showPassword2 = ref(false)
const submitting = ref(false)
const submitError = ref('')

// 密码规则：8~64 位，且必须同时包含英文字母和数字（与后端 auth/service.py 的 _validate_password 一致）
const passwordError = computed(() => {
  const value = password.value
  if (!value) return ''
  if (value.length < 8) return '密码至少需要 8 位字符'
  if (value.length > 64) return '密码不能超过 64 位字符'
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return '密码需同时包含字母和数字'
  return ''
})

// 规则错误在失焦或提交后展示；重新输入后自动消失
const showPasswordError = computed(() => !!passwordError.value && passwordTouched.value)

const emailError = computed(() => {
  const value = email.value.trim()
  if (!value) return emailTouched.value ? '请输入邮箱' : ''
  if (value.length > 254) return '邮箱不能超过 254 个字符'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return '请输入有效的邮箱地址，例如 name@example.com'
  return ''
})

// 确认密码：输入过程中实时比对，不需要等待失焦
const confirmError = computed(() => {
  if (!password2.value) return confirmTouched.value ? '请再次输入密码' : ''
  if (!password.value) return '请先输入上方密码'
  if (password.value !== password2.value) return '两次输入的密码不一致，请重新确认'
  return ''
})

// 两次密码一致且都非空时，展示绿色“验证通过”
const confirmPassed = computed(
  () => !!password.value && !!password2.value && password.value === password2.value,
)

async function handleSubmit() {
  emailTouched.value = true
  passwordTouched.value = true
  confirmTouched.value = true
  submitError.value = ''
  if (emailError.value) return
  if (passwordError.value) return
  if (!password2.value) return
  if (confirmError.value) return
  if (submitting.value) return
  submitting.value = true
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.value.trim(),
        display_name: displayName.value.trim(),
        email: email.value.trim(),
        reason: reason.value.trim(),
        password: password.value,
        password2: password2.value,
      }),
    })
    const payload = (await response.json().catch(() => ({}))) as { message?: string; error?: string; application?: unknown }
    if (!response.ok) {
      submitError.value = payload.error || `提交失败（HTTP ${response.status}）`
      return
    }
    await router.push({
      name: 'registration-status',
      query: { from: 'register', username: username.value.trim() },
    })
  } catch {
    submitError.value = '网络异常，注册申请未提交，请稍后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="login-page register-page">
    <section class="login-brand-panel" aria-label="票夹发票共享平台介绍">
      <div class="login-brand"><span class="login-brand-logo" aria-hidden="true">票</span><div class="login-brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="login-brand-content"><div class="login-eyebrow">START YOUR INVOICE SHARING SPACE</div><h1>让每一张发票，<br><span>共享得更简单。</span></h1><p>创建你的发票共享账户。<br>与项目成员共享发票，协作整理与归档。</p></div>
      <div class="login-receipt" aria-hidden="true"><div class="login-receipt-head"><b>票夹</b><span>电子发票</span></div><small>项目共享</small><strong>协作清晰</strong><span class="login-receipt-status">✓ 随时共享发票</span></div>
      <div class="login-brand-footer">清晰可靠的发票共享协作平台</div>
    </section>
    <section class="login-form-panel"><div class="login-card register-card">
      <h2>创建账户</h2><p class="login-intro">填写以下信息，提交账号开通申请。</p>

      <form @submit.prevent="handleSubmit">
          <div class="login-form-group"><label for="username">用户名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" v-model="username" type="text" name="username" placeholder="请输入用户名" autocomplete="username" maxlength="45" required></div></div>
          <div class="login-form-group"><label for="display_name">姓名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="display_name" v-model="displayName" type="text" name="display_name" placeholder="请输入姓名" autocomplete="name" maxlength="100" required></div></div>
          <div class="login-form-group">
            <label for="email">邮箱</label>
            <div class="login-input-wrap" :class="{ 'is-error': !!emailError }">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
              <input id="email" v-model="email" type="email" name="email" placeholder="请输入常用邮箱" autocomplete="email" maxlength="254" required :aria-invalid="!!emailError" aria-describedby="email-hint" @blur="emailTouched = true">
            </div>
            <p v-if="emailError" id="email-hint" class="register-error" role="alert">{{ emailError }}</p>
            <p v-else id="email-hint" class="register-hint">用于登记联系信息；邮件审核通知将在后续版本中提供</p>
          </div>
          <div class="login-form-group"><label for="reason">申请理由</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/></svg><input id="reason" v-model="reason" type="text" name="reason" placeholder="例如：会计专业学生，需要整理实习期间的报销发票" maxlength="1000" required></div></div>

          <!-- 密码：8~64 位且必须同时包含字母和数字 -->
          <div class="login-form-group">
            <label for="password">密码</label>
            <div class="login-input-wrap has-toggle" :class="{ 'is-error': showPasswordError }">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
              <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'" name="password" placeholder="请设置密码" autocomplete="new-password" minlength="8" maxlength="64" required :aria-invalid="showPasswordError" aria-describedby="password-hint" @blur="passwordTouched = true">
              <button class="login-pw-toggle" type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword">
                <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.8A16.9 16.9 0 0 0 2.5 12S6 18.5 12 18.5c1.1 0 2.1-.2 3-.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke-linecap="round"/></svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
            </div>
            <p v-if="showPasswordError" id="password-hint" class="register-error" role="alert">{{ passwordError }}</p>
            <p v-else id="password-hint" class="register-hint">密码长度为 8–64 位，且需同时包含字母和数字</p>
          </div>

          <!-- 确认密码：实时比对，不一致红色提示，一致绿色“验证通过” -->
          <div class="login-form-group">
            <label for="password2">确认密码</label>
            <div class="login-input-wrap has-toggle" :class="{ 'is-error': !!confirmError, 'is-ok': confirmPassed && !confirmError }">
              <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
              <input id="password2" v-model="password2" :type="showPassword2 ? 'text' : 'password'" name="password2" placeholder="请再次输入密码" autocomplete="new-password" minlength="8" maxlength="64" required :aria-invalid="!!confirmError" :aria-describedby="confirmError ? 'password2-error' : (confirmPassed ? 'password2-ok' : undefined)" @blur="confirmTouched = true">
              <button class="login-pw-toggle" type="button" :aria-label="showPassword2 ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword2" @click="showPassword2 = !showPassword2">
                <svg v-if="showPassword2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.8A16.9 16.9 0 0 0 2.5 12S6 18.5 12 18.5c1.1 0 2.1-.2 3-.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke-linecap="round"/></svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
            </div>
            <p v-if="confirmError" id="password2-error" class="register-error" role="alert">{{ confirmError }}</p>
            <p v-else-if="confirmPassed" id="password2-ok" class="register-ok" role="status">两次输入的密码一致，验证通过</p>
          </div>

          <p v-if="submitError" class="register-error" role="alert">{{ submitError }}</p>
          <input class="login-submit" type="submit" :value="submitting ? '提交中…' : '注册'" :disabled="submitting">
      </form>
      <div class="login-register-row">
        <div>已经有账户？<RouterLink to="/">返回登录</RouterLink></div>
        <div class="login-register-secondary">已提交申请？<RouterLink to="/registration-status">查询审核状态</RouterLink></div>
      </div>
    </div></section>
  </main>
</template>
