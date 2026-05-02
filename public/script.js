const BASE = '';  // empty string = relative URLs, works on any port
let appConfig = null;

function show(id) {
  document.getElementById('home').style.display = id === 'home' ? 'block' : 'none';
  document.querySelectorAll('.form-section').forEach(el => el.classList.remove('active'));
  if (id !== 'home') document.getElementById(id).classList.add('active');
}

function setResult(id, type, msg) {
  const el = document.getElementById(id);
  el.className = 'result ' + type;
  el.style.display = 'block';
  el.textContent = msg;
}

async function getConfig() {
  if (appConfig) return appConfig;
  const res = await fetch(`${BASE}/api/config`);
  if (!res.ok) throw new Error('Could not load payment config.');
  appConfig = await res.json();
  return appConfig;
}

function parseAmount(id) {
  const amount = Number.parseInt(document.getElementById(id).value, 10);
  return Number.isInteger(amount) && amount > 0 ? amount : null;
}

async function submitPay() {
  const name   = document.getElementById('pay-name').value.trim();
  const email  = document.getElementById('pay-email').value.trim();
  const amount = parseAmount('pay-amount');

  if (!name || !email || !amount) {
    return setResult('pay-result', 'error', 'All fields are required.');
  }

  setResult('pay-result', 'loading', 'Sending request...');

  try {
    const config = await getConfig();

    if (!config.publicKey) {
      return setResult('pay-result', 'error', 'Squad public key is not configured on the server.');
    }

    const res  = await fetch(`${BASE}/api/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, email, customer_name: name }),
    });
    const data = await res.json();

    if (!res.ok) {
      return setResult('pay-result', 'error', data?.message || data?.details?.message || 'Request failed.');
    }

    const reference = data?.data?.transaction_ref || data?.data?.reference || data?.reference;

    if (!reference) {
      return setResult('pay-result', 'error', 'No reference returned.\n' + JSON.stringify(data));
    }

    setResult('pay-result', 'loading', 'Opening payment modal...');

    const squadInstance = new squad({
      onClose:   () => setResult('pay-result', 'error', 'Payment was closed.'),
      onLoad:    () => squadInstance.open(),
      onSuccess: (successData) => {
        setResult('pay-result', 'success', 'Payment successful! Ref: ' + (successData?.transaction_ref || reference));
        show('home');
      },
      key:             config.publicKey,
      email,
      amount,
      currency_code:   config.currency || 'NGN',
      customer_name:   name,
      transaction_ref: reference,
    });

    squadInstance.setup();

  } catch (e) {
    setResult('pay-result', 'error', e.message);  // show real error
  }
}

async function submitVirtual() {
  const virtual_account_number = document.getElementById('va-number').value.trim();
  const amount = parseAmount('va-amount');

  if (!virtual_account_number || !amount) {
    return setResult('va-result', 'error', 'All fields are required.');
  }

  setResult('va-result', 'loading', 'Sending request...');

  try {
    const res  = await fetch(`${BASE}/api/virtual-account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ virtual_account_number, amount }),
    });
    const data = await res.json();

    if (res.ok) {
      setResult('va-result', 'success', 'Success!\n' + JSON.stringify(data, null, 2));
    } else {
      setResult('va-result', 'error', data?.message || data?.details?.message || 'Request failed.');
    }
  } catch (e) {
    setResult('va-result', 'error', e.message);  // show real error
  }
}