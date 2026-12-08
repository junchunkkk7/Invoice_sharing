<script setup lang="ts">
import '../styles/login.css'
</script>

<template>
  <main class="login-page">
    <section class="brand-panel" aria-label="票夹产品介绍">
      <div class="brand"><span class="brand-logo" aria-hidden="true">票</span><div class="brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="brand-content"><div class="eyebrow">YOUR INVOICE WORKSPACE</div><h1>每一张发票，<br><span>都有使用的价值。</span></h1><p>发票共享平台，把报销一步步理清。<br>登录后继续管理你的电子发票。</p></div>
      <div class="receipt" aria-hidden="true"><div class="receipt-head"><b>票夹</b><span>电子发票</span></div><small>价税合计</small><strong>¥ 295.00</strong><span class="receipt-status">✓ 已兑换发票</span></div>
      <div class="brand-footer">简洁美观的发票共享平台</div>
    </section>
    <section class="form-panel"><div class="login-card">
      <h2>欢迎回来</h2><p class="login-intro">登录你的账户，继续整理发票与共享记录。</p>
      <form action="/login" method="post">
        <div class="form-group"><label for="username">用户名</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" type="text" name="username" placeholder="请输入用户名" autocomplete="username" required></div></div>
        <div class="form-group"><label for="password">密码</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password" type="password" name="password" placeholder="请输入密码" autocomplete="current-password" required></div></div>
        <input type="submit" value="登录">
      </form>
      <div class="register-row">还没有账户？<RouterLink to="/register">立即注册</RouterLink></div>
    </div></section>
  </main>
</template>
