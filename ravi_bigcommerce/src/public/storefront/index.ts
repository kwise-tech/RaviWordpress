type OtpAction = 'login' | 'register';

interface SendOtpResponse {
  maskId: string;
  method: string;
  message: string;
  fallbackMethods: string[];
}

interface VerifyResponse {
  success: boolean;
  message: string;
  loginRedirectUrl?: string;
}

const TEMPLATE = `
  <div class="authyo-otp-auth-container">
    <div class="authyo-otp-widget">
      <div class="authyo-tabs">
        <button class="authyo-tab is-active" data-view="login">Login</button>
        <button class="authyo-tab" data-view="register">Register</button>
      </div>
      <div class="authyo-view" data-view="login"></div>
      <div class="authyo-view authyo-hidden" data-view="register"></div>
    </div>
  </div>
`;

const LOGIN_TEMPLATE = `
  <h2>Login with OTP</h2>
  <form class="authyo-form" data-action="login">
    <label>
      <span>Email address or mobile number</span>
      <input type="text" name="identifier" required autocomplete="off" />
    </label>
    <div class="authyo-actions">
      <button type="button" class="authyo-button" data-role="send">Send OTP</button>
    </div>
    <div class="authyo-otp-section authyo-hidden">
      <label>
        <span>Enter OTP</span>
        <input type="text" name="otp" maxlength="8" />
      </label>
      <div class="authyo-actions">
        <button type="button" class="authyo-button authyo-button-primary" data-role="verify">
          Verify &amp; Login
        </button>
        <button type="button" class="authyo-button" data-role="resend">Resend OTP</button>
      </div>
      <div class="authyo-fallback authyo-hidden" data-role="fallback"></div>
    </div>
    <p class="authyo-message" data-role="message"></p>
  </form>
`;

const REGISTER_TEMPLATE = `
  <h2>Register with OTP</h2>
  <form class="authyo-form" data-action="register">
    <label>
      <span>Email address or mobile number</span>
      <input type="text" name="identifier" required autocomplete="off" />
    </label>
    <label>
      <span>First name</span>
      <input type="text" name="firstName" autocomplete="given-name" />
    </label>
    <label>
      <span>Last name</span>
      <input type="text" name="lastName" autocomplete="family-name" />
    </label>
    <label>
      <span>Create password</span>
      <input type="password" name="password" autocomplete="new-password" />
    </label>
    <div class="authyo-actions">
      <button type="button" class="authyo-button" data-role="send">Send OTP</button>
    </div>
    <div class="authyo-otp-section authyo-hidden">
      <label>
        <span>Enter OTP</span>
        <input type="text" name="otp" maxlength="8" />
      </label>
      <div class="authyo-actions">
        <button type="button" class="authyo-button authyo-button-primary" data-role="verify">
          Verify &amp; Create Account
        </button>
        <button type="button" class="authyo-button" data-role="resend">Resend OTP</button>
      </div>
      <div class="authyo-fallback authyo-hidden" data-role="fallback"></div>
    </div>
    <p class="authyo-message" data-role="message"></p>
  </form>
`;

const appendStyles = () => {
  if (document.getElementById('authyo-storefront-style')) {
    return;
  }
  const link = document.createElement('link');
  link.id = 'authyo-storefront-style';
  link.rel = 'stylesheet';
  link.href = '/public/auth-form.css';
  document.head.appendChild(link);

  const linkLogin = document.createElement('link');
  linkLogin.rel = 'stylesheet';
  linkLogin.href = '/public/login-form.css';
  document.head.appendChild(linkLogin);

  const linkRegister = document.createElement('link');
  linkRegister.rel = 'stylesheet';
  linkRegister.href = '/public/register-form.css';
  document.head.appendChild(linkRegister);

  const universal = document.createElement('link');
  universal.rel = 'stylesheet';
  universal.href = '/public/universal-theme-fix.css';
  document.head.appendChild(universal);
};

const parseStoreHash = (): string | null => {
  const currentScript = document.currentScript as HTMLScriptElement | null;
  if (currentScript) {
    const url = new URL(currentScript.src, window.location.href);
    return url.searchParams.get('store');
  }
  const script = document.querySelector<HTMLScriptElement>('script[src*="authyo.js"]');
  if (!script) return null;
  const url = new URL(script.src, window.location.href);
  return url.searchParams.get('store');
};

const createFallbackButtons = (methods: string[], onSelect: (method: string) => void): HTMLElement => {
  const wrapper = document.createElement('div');
  wrapper.className = 'authyo-fallback-buttons';
  wrapper.innerHTML = `<p>Try another channel:</p>`;
  methods.forEach((method) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'authyo-button';
    button.textContent = method.toUpperCase();
    button.addEventListener('click', () => onSelect(method));
    wrapper.appendChild(button);
  });
  return wrapper;
};

const countdown = (duration: number, onTick: (seconds: number) => void) => {
  let remaining = duration;
  onTick(remaining);
  const interval = window.setInterval(() => {
    remaining -= 1;
    onTick(Math.max(0, remaining));
    if (remaining <= 0) {
      window.clearInterval(interval);
    }
  }, 1000);
  return () => window.clearInterval(interval);
};

const apiFetch = async <T>(storeHash: string, path: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(`/api/storefront/${storeHash}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
};

const buildFormLogic = (root: HTMLElement, storeHash: string, action: OtpAction) => {
  const message = root.querySelector<HTMLParagraphElement>('[data-role="message"]')!;
  const otpSection = root.querySelector<HTMLElement>('.authyo-otp-section')!;
  const fallbackContainer = root.querySelector<HTMLDivElement>('[data-role="fallback"]')!;
  const sendBtn = root.querySelector<HTMLButtonElement>('[data-role="send"]')!;
  const verifyBtn = root.querySelector<HTMLButtonElement>('[data-role="verify"]')!;
  const resendBtn = root.querySelector<HTMLButtonElement>('[data-role="resend"]')!;
  const identifierInput = root.querySelector<HTMLInputElement>('input[name="identifier"]')!;
  const otpInput = root.querySelector<HTMLInputElement>('input[name="otp"]')!;

  let maskId: string | null = null;
  let fallbackMethods: string[] = [];
  let stopCountdown: (() => void) | null = null;

  const setMessage = (text: string, type: 'info' | 'error' | 'success' = 'info') => {
    message.textContent = text;
    message.dataset.status = type;
  };

  const resetOtpSection = () => {
    maskId = null;
    fallbackMethods = [];
    otpInput.value = '';
    otpSection.classList.add('authyo-hidden');
    fallbackContainer.innerHTML = '';
    fallbackContainer.classList.add('authyo-hidden');
    if (stopCountdown) stopCountdown();
  };

  const buildRegistrationPayload = (): RegistrationPayload => {
    const payload: RegistrationPayload = {};
    const form = root.closest('form') as HTMLFormElement;
    const firstName = form.querySelector<HTMLInputElement>('input[name="firstName"]')?.value.trim();
    const lastName = form.querySelector<HTMLInputElement>('input[name="lastName"]')?.value.trim();
    const password = form.querySelector<HTMLInputElement>('input[name="password"]')?.value.trim();
    if (firstName) payload.firstName = firstName;
    if (lastName) payload.lastName = lastName;
    if (password) payload.password = password;
    return payload;
  };

  const handleSend = async (method?: string) => {
    const identifier = identifierInput.value.trim();
    if (!identifier) {
      setMessage('Please enter your email or mobile number.', 'error');
      return;
    }
    setMessage('Sending OTP…', 'info');
    sendBtn.disabled = true;
    try {
      const data = await apiFetch<SendOtpResponse>(storeHash, '/otp/send', {
        method: 'POST',
        body: JSON.stringify({ identifier, action, method }),
      });
      maskId = data.maskId;
      fallbackMethods = data.fallbackMethods;
      otpSection.classList.remove('authyo-hidden');
      otpInput.focus();
      setMessage(data.message, 'success');
      if (stopCountdown) stopCountdown();
      stopCountdown = countdown(30, (seconds) => {
        resendBtn.textContent = seconds > 0 ? `Resend OTP (${seconds}s)` : 'Resend OTP';
        resendBtn.disabled = seconds > 0;
        if (seconds === 0 && fallbackMethods.length) {
          fallbackContainer.innerHTML = '';
          fallbackContainer.appendChild(
            createFallbackButtons(fallbackMethods, (fallbackMethod) => handleSend(fallbackMethod)),
          );
          fallbackContainer.classList.remove('authyo-hidden');
        }
      });
    } catch (error) {
      setMessage((error as Error).message, 'error');
      resetOtpSection();
    } finally {
      sendBtn.disabled = false;
    }
  };

  const handleVerify = async () => {
    if (!maskId) {
      setMessage('Request an OTP first.', 'error');
      return;
    }
    const otp = otpInput.value.trim();
    if (!otp) {
      setMessage('Enter the OTP you received.', 'error');
      return;
    }
    setMessage('Verifying…', 'info');
    verifyBtn.disabled = true;
    try {
      const payload: any = { identifier: identifierInput.value.trim(), otp, maskId, action };
      if (action === 'register') {
        payload.registration = buildRegistrationPayload();
      }
      const result = await apiFetch<VerifyResponse>(storeHash, '/otp/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMessage(result.message, 'success');
      if (result.loginRedirectUrl) {
        window.location.href = result.loginRedirectUrl;
      }
    } catch (error) {
      setMessage((error as Error).message, 'error');
    } finally {
      verifyBtn.disabled = false;
    }
  };

  sendBtn.addEventListener('click', () => handleSend());
  resendBtn.addEventListener('click', () => handleSend());
  verifyBtn.addEventListener('click', handleVerify);
};

const bootstrap = () => {
  const storeHash = parseStoreHash();
  if (!storeHash) {
    console.warn('[Authyo] Missing store hash');
    return;
  }

  appendStyles();

  const container = document.createElement('div');
  container.innerHTML = TEMPLATE;

  const widget = container.querySelector('.authyo-otp-widget') as HTMLElement;
  const loginView = container.querySelector('[data-view="login"]') as HTMLElement;
  const registerView = container.querySelector('[data-view="register"]') as HTMLElement;

  loginView.innerHTML = LOGIN_TEMPLATE;
  registerView.innerHTML = REGISTER_TEMPLATE;

  const tabButtons = widget.querySelectorAll<HTMLButtonElement>('.authyo-tab');
  tabButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.dataset.view;
      tabButtons.forEach((btn) => btn.classList.toggle('is-active', btn === button));
      widget
        .querySelectorAll<HTMLElement>('.authyo-view')
        .forEach((view) => view.classList.toggle('authyo-hidden', view.dataset.view !== target));
    });
  });

  buildFormLogic(loginView.querySelector('form')!, storeHash, 'login');
  buildFormLogic(registerView.querySelector('form')!, storeHash, 'register');

  const mountTarget =
    document.getElementById('main-content') ||
    document.querySelector('.page') ||
    document.body;
  mountTarget.prepend(container);
};

document.addEventListener('DOMContentLoaded', bootstrap);
