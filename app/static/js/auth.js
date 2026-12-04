/* ==========================================================================
   auth.js —— 登录页 / 注册页交互脚本（原生 JavaScript，无框架）
   --------------------------------------------------------------------------
   负责：
   1. 字段必填与格式校验，错误 / 通过状态实时提示；
   2. 注册页「确认密码」实时一致性校验：
      - 两次输入不一致 → 红色错误提示；
      - 两次输入一致   → 绿色“验证通过”提示；
   3. 密码显示 / 隐藏切换；
   4. 提交按钮加载态，防止重复提交；
   5. 【后端接口预留】统一的 JSON 接口调用位置（见下方 API 配置区）。
   ========================================================================== */

(function () {
  'use strict';

  /* ========================================================================
   * 一、后端接口配置（接口预留）
   * ------------------------------------------------------------------------
   * 当前页面默认使用 Flask 原生表单提交：POST /login、POST /register，
   * 字段为 username / password / password2，可参考 app/auth/routes.py。
   *
   * 后端若提供 JSON 接口（见项目根目录 API.md 的 /api/v1 约定），
   * 只需：
   *   1) 把 API_ENABLED 改为 true；
   *   2) 按实际地址修改 API_BASE；
   *   3) 按实际字段修改 buildApiPayload() 中的键名；
   *   4) 按实际返回结构调整 handleApiSuccess() 中的取值。
   * ====================================================================== */

  /** JSON 接口开关：false 时走 Flask 原生表单提交，true 时走 fetch 调用 */
  var API_ENABLED = false;

  /** 接口基础路径，与 API.md 中的 Base path 保持一致 */
  var API_BASE = '/api/v1';

  /** 登录 / 注册接口路径（后端确认后可直接修改） */
  var API_ENDPOINTS = {
    login: '/auth/login',
    register: '/auth/register'
  };

  /* ========================================================================
   * 二、通用工具
   * ====================================================================== */

  var ICON_ERROR =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"></circle><path d="M12 8v4.5M12 16h.01" stroke-linecap="round"></path></svg>';

  var ICON_OK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"></circle>' +
    '<path d="m8.4 12.2 2.5 2.5 4.7-5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

  /** 查询单个元素 */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  /** 查询多个元素为数组 */
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /** 转义 HTML，防止提示文案里的特殊字符破坏结构 */
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /**
   * 设置字段的校验状态
   * @param {HTMLElement} group   .form-group 容器
   * @param {'idle'|'invalid'|'valid'} status 状态
   * @param {string} [message]    提示文案，空字符串表示清除
   */
  function setFieldState(group, status, message) {
    if (!group) return;

    group.classList.toggle('is-invalid', status === 'invalid');
    group.classList.toggle('is-valid', status === 'valid');

    var input = group.querySelector('input');
    if (input) {
      input.setAttribute('aria-invalid', status === 'invalid' ? 'true' : 'false');
    }

    var msg = group.querySelector('.field-msg');
    if (!msg) return;

    if (!message) {
      msg.className = 'field-msg';
      msg.innerHTML = '';
      return;
    }

    msg.className = 'field-msg ' + (status === 'valid' ? 'is-success' : 'is-error');
    msg.innerHTML =
      (status === 'valid' ? ICON_OK : ICON_ERROR) + '<span>' + escapeHtml(message) + '</span>';
  }

  /** 清除字段状态 */
  function clearField(group) {
    setFieldState(group, 'idle', '');
  }

  /** 让第一个校验失败的输入框获得焦点 */
  function focusFirstInvalid(form) {
    var input = form.querySelector('.form-group.is-invalid input');
    if (input) {
      input.focus();
      input.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  /** 切换提交按钮的加载状态 */
  function setLoading(button, loading, loadingText) {
    if (!button) return;
    var textEl = button.querySelector('.btn-text');

    if (loading) {
      if (textEl && loadingText) {
        button.dataset.originalText = textEl.textContent;
        textEl.textContent = loadingText;
      }
      button.classList.add('is-loading');
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    } else {
      button.classList.remove('is-loading');
      button.disabled = false;
      button.removeAttribute('aria-busy');
      if (textEl && button.dataset.originalText) {
        textEl.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  /** 在表单上方显示一条客户端错误（复用 .form-alert 样式） */
  function showClientAlert(card, message) {
    var alert = card.querySelector('.form-alert.js-client-alert');
    if (!alert) {
      alert = document.createElement('div');
      alert.className = 'form-alert js-client-alert';
      alert.setAttribute('role', 'alert');
      var form = card.querySelector('form');
      card.insertBefore(alert, form);
    }
    alert.innerHTML = ICON_ERROR + '<span>' + escapeHtml(message) + '</span>';
  }

  /* ========================================================================
   * 三、校验规则
   * ====================================================================== */

  /** 用户名：3~20 位，支持中英文、数字、下划线 */
  var USERNAME_PATTERN = /^[A-Za-z0-9_\u4e00-\u9fa5]{3,20}$/;

  function validateUsername(group, requiredMessage) {
    var input = group.querySelector('input');
    var value = input.value.trim();

    if (!value) {
      setFieldState(group, 'invalid', requiredMessage || '请输入用户名');
      return false;
    }
    if (!USERNAME_PATTERN.test(value)) {
      setFieldState(group, 'invalid', '用户名需为 3~20 位中英文、数字或下划线');
      return false;
    }
    clearField(group);
    return true;
  }

  function validatePassword(group, minLength) {
    var input = group.querySelector('input');
    var value = input.value;

    if (!value) {
      setFieldState(group, 'invalid', '请输入密码');
      return false;
    }
    if (minLength && value.length < minLength) {
      setFieldState(group, 'invalid', '密码至少需要 ' + minLength + ' 位字符');
      return false;
    }
    if (/\s/.test(value)) {
      setFieldState(group, 'invalid', '密码不能包含空格');
      return false;
    }
    clearField(group);
    return true;
  }

  /* ========================================================================
   * 四、登录页逻辑
   * ====================================================================== */
  function initLoginPage() {
    var form = $('#loginForm');
    if (!form) return;

    var usernameGroup = $('#usernameGroup');
    var passwordGroup = $('#passwordGroup');
    var submitBtn = $('#submitBtn');
    var card = $('.login-card');

    var usernameInput = usernameGroup.querySelector('input');
    var passwordInput = passwordGroup.querySelector('input');

    // 失焦校验 + 输入时清除错误，避免用户一输入就一直红着
    usernameInput.addEventListener('blur', function () {
      if (!usernameInput.value.trim()) {
        setFieldState(usernameGroup, 'invalid', '请输入用户名');
      } else {
        clearField(usernameGroup);
      }
    });
    usernameInput.addEventListener('input', function () {
      if (usernameGroup.classList.contains('is-invalid') && usernameInput.value.trim()) {
        clearField(usernameGroup);
      }
    });

    passwordInput.addEventListener('blur', function () {
      if (!passwordInput.value) {
        setFieldState(passwordGroup, 'invalid', '请输入密码');
      } else {
        clearField(passwordGroup);
      }
    });
    passwordInput.addEventListener('input', function () {
      if (passwordGroup.classList.contains('is-invalid') && passwordInput.value) {
        clearField(passwordGroup);
      }
    });

    form.addEventListener('submit', function (event) {
      var okUsername = true;
      var okPassword = true;

      if (!usernameInput.value.trim()) {
        setFieldState(usernameGroup, 'invalid', '请输入用户名');
        okUsername = false;
      }
      if (!passwordInput.value) {
        setFieldState(passwordGroup, 'invalid', '请输入密码');
        okPassword = false;
      }

      if (!okUsername || !okPassword) {
        event.preventDefault();
        focusFirstInvalid(form);
        return;
      }

      // 接口模式：阻止原生提交，改为 fetch 调用 JSON 接口
      if (API_ENABLED) {
        event.preventDefault();
        submitLoginByApi(card, form, submitBtn, {
          username: usernameInput.value.trim(),
          password: passwordInput.value
        });
        return;
      }

      // 表单模式：放行原生提交，仅展示加载态（页面即将跳转）
      setLoading(submitBtn, true, '登录中…');
    });
  }

  /**
   * 【后端接口预留 · 登录】
   * 请求：POST {API_BASE}/auth/login
   * 请求头：Content-Type: application/json
   * 请求体：{ "username": "zhangsan", "password": "******" }
   * 成功：HTTP 200，{ "data": { "access_token": "...", "user": { ... } } }
   * 失败：HTTP 4xx，{ "error": { "code": "...", "message": "..." } }
   */
  function submitLoginByApi(card, form, submitBtn, payload) {
    setLoading(submitBtn, true, '登录中…');
    fetch(API_BASE + API_ENDPOINTS.login, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin'
    })
      .then(function (response) {
        return response.json().then(function (json) {
          if (!response.ok) {
            var msg = (json && json.error && json.error.message) || '登录失败，请检查用户名和密码';
            throw new Error(msg);
          }
          return json;
        });
      })
      .then(function (json) {
        // 按实际返回结构调整：此处假设 { data: { access_token } }
        var token = json && json.data && json.data.access_token;
        if (token) {
          try {
            localStorage.setItem('invoice_access_token', token);
          } catch (e) {
            /* 隐私模式下忽略存储失败 */
          }
        }
        window.location.href = '/index';
      })
      .catch(function (error) {
        setLoading(submitBtn, false);
        showClientAlert(card, error.message || '网络异常，请稍后重试');
      });
  }

  /* ========================================================================
   * 五、注册页逻辑（含确认密码实时校验）
   * ====================================================================== */
  function initRegisterPage() {
    var form = $('#registerForm');
    if (!form) return;

    var usernameGroup = $('#usernameGroup');
    var passwordGroup = $('#passwordGroup');
    var password2Group = $('#password2Group');
    var submitBtn = $('#submitBtn');
    var card = $('.register-card');

    var usernameInput = usernameGroup.querySelector('input');
    var passwordInput = passwordGroup.querySelector('input');
    var password2Input = password2Group.querySelector('input');

    /**
     * 同步确认密码状态
     * - 未填写：清空提示；
     * - 与密码不一致：红色错误；
     * - 与密码一致：绿色验证通过。
     */
    function syncPassword2State() {
      var password = passwordInput.value;
      var confirm = password2Input.value;

      if (!confirm) {
        clearField(password2Group);
        return;
      }

      if (!password) {
        setFieldState(password2Group, 'invalid', '请先输入上方密码');
        return;
      }

      if (password !== confirm) {
        setFieldState(password2Group, 'invalid', '两次输入的密码不一致，请重新确认');
        return;
      }

      setFieldState(password2Group, 'valid', '两次输入的密码一致，验证通过');
    }

    // 密码框输入：同步更新确认密码状态（原密码被修改后需要重新比对）
    passwordInput.addEventListener('input', function () {
      if (passwordGroup.classList.contains('is-invalid')) {
        if (passwordInput.value && !/\s/.test(passwordInput.value) && passwordInput.value.length >= 6) {
          clearField(passwordGroup);
        }
      }
      if (password2Input.value) {
        syncPassword2State();
      }
    });

    // 确认密码框输入：实时校验
    password2Input.addEventListener('input', syncPassword2State);

    // 失焦：空值时提示必填
    password2Input.addEventListener('blur', function () {
      if (!password2Input.value) {
        setFieldState(password2Group, 'invalid', '请再次输入密码');
      } else {
        syncPassword2State();
      }
    });

    usernameInput.addEventListener('blur', function () {
      validateUsername(usernameGroup, '请输入用户名');
    });

    passwordInput.addEventListener('blur', function () {
      if (!passwordInput.value) {
        setFieldState(passwordGroup, 'invalid', '请设置密码');
      } else if (passwordInput.value.length < 6) {
        setFieldState(passwordGroup, 'invalid', '密码至少需要 6 位字符');
      } else {
        clearField(passwordGroup);
      }
    });

    // 用户名输入时收起错误提示
    usernameInput.addEventListener('input', function () {
      if (usernameGroup.classList.contains('is-invalid') && usernameInput.value.trim()) {
        clearField(usernameGroup);
      }
    });

    form.addEventListener('submit', function (event) {
      var okUsername = validateUsername(usernameGroup, '请输入用户名');

      var okPassword = true;
      if (!passwordInput.value) {
        setFieldState(passwordGroup, 'invalid', '请设置密码');
        okPassword = false;
      } else if (passwordInput.value.length < 6) {
        setFieldState(passwordGroup, 'invalid', '密码至少需要 6 位字符');
        okPassword = false;
      } else if (/\s/.test(passwordInput.value)) {
        setFieldState(passwordGroup, 'invalid', '密码不能包含空格');
        okPassword = false;
      }

      // 提交前再完整校验一次两次密码是否一致
      var okConfirm = true;
      if (!password2Input.value) {
        setFieldState(password2Group, 'invalid', '请再次输入密码');
        okConfirm = false;
      } else if (passwordInput.value !== password2Input.value) {
        setFieldState(password2Group, 'invalid', '两次输入的密码不一致，请重新确认');
        okConfirm = false;
      }

      if (!okUsername || !okPassword || !okConfirm) {
        event.preventDefault();
        focusFirstInvalid(form);
        return;
      }

      // 接口模式：阻止原生提交，改为 fetch 调用 JSON 接口
      if (API_ENABLED) {
        event.preventDefault();
        submitRegisterByApi(card, form, submitBtn, {
          username: usernameInput.value.trim(),
          password: passwordInput.value,
          password2: password2Input.value
        });
        return;
      }

      // 表单模式：放行原生提交（POST /register）
      setLoading(submitBtn, true, '注册中…');
    });
  }

  /**
   * 【后端接口预留 · 注册】
   * 请求：POST {API_BASE}/auth/register
   * 请求体：
   * {
   *   "username": "zhangsan",
   *   "password": "******",
   *   "password_confirm": "******"   // 字段名按后端约定调整；当前表单使用 password2
   * }
   * 成功：HTTP 201，{ "data": { "user_id": "101", "login_name": "zhangsan" } }
   * 失败：HTTP 409（用户名已存在）等，{ "error": { "code": "...", "message": "..." } }
   */
  function submitRegisterByApi(card, form, submitBtn, payload) {
    setLoading(submitBtn, true, '注册中…');

    // 按 API.md 的 snake_case 约定组装请求体；若后端字段不同，只改这里
    var body = {
      login_name: payload.username,
      username: payload.username,
      password: payload.password,
      password_confirm: payload.password2
    };

    fetch(API_BASE + API_ENDPOINTS.register, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin'
    })
      .then(function (response) {
        return response.json().then(function (json) {
          if (!response.ok) {
            var msg = (json && json.error && json.error.message) || '注册失败，请稍后重试';
            throw new Error(msg);
          }
          return json;
        });
      })
      .then(function () {
        // 注册成功后回到登录页，并展示成功提示（与表单模式保持一致）
        window.location.href = '/?registered=1';
      })
      .catch(function (error) {
        setLoading(submitBtn, false);
        showClientAlert(card, error.message || '网络异常，请稍后重试');
      });
  }

  /* ========================================================================
   * 六、密码显示 / 隐藏（两个页面共用）
   * ====================================================================== */
  function initPasswordToggles() {
    $$('[data-toggle-password]').forEach(function (button) {
      button.addEventListener('click', function () {
        var input = document.getElementById(button.getAttribute('data-toggle-password'));
        if (!input) return;

        var willShow = input.type === 'password';
        input.type = willShow ? 'text' : 'password';
        button.setAttribute('aria-pressed', willShow ? 'true' : 'false');
        button.setAttribute('aria-label', willShow ? '隐藏密码' : '显示密码');
        input.focus();
      });
    });
  }

  /* ========================================================================
   * 七、页面初始化
   * ====================================================================== */
  document.addEventListener('DOMContentLoaded', function () {
    initPasswordToggles();

    var page = document.body.getAttribute('data-page');
    if (page === 'login') initLoginPage();
    if (page === 'register') initRegisterPage();
  });
})();
