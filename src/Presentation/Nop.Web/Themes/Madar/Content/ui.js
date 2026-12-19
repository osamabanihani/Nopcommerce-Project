(()=>{const open=document.getElementById('madar-help-open'),panel=document.getElementById('madar-help-panel'),close=document.getElementById('madar-help-close');if(!open||!panel)return;function toggle(show){panel.hidden=!show;open.setAttribute('aria-expanded',String(show));if(show)document.getElementById('madar-help-query').focus();else{panel.dispatchEvent(new Event('madar:close'));open.focus()}}open.addEventListener('click',()=>toggle(panel.hidden));close.addEventListener('click',()=>toggle(false));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();toggle(false)}})})();
/* Progressive guidance: nopCommerce remains responsible for cart and checkout. */
(() => {
  const ar = document.documentElement.lang.startsWith('ar');
  const t = (a, e) => ar ? a : e;
  function note(parent, title, text) {
    if (!parent) return;
    const box = document.createElement('aside'); box.className = 'madar-journey-note';
    const h = document.createElement('strong'), p = document.createElement('p');
    h.textContent = title; p.textContent = text; box.append(h, p); parent.append(box);
  }
  const cart = document.querySelector('.shopping-cart-page');
  const checkout = document.querySelector('.checkout-page');
  const completed = checkout && (checkout.classList.contains('order-completed') || checkout.querySelector('.order-completed'));
  if (cart || checkout) {
    const nav = document.createElement('nav'); nav.className = 'madar-journey';
    nav.setAttribute('aria-label', t('مراحل الطلب', 'Order progress'));
    const list = document.createElement('ol');
    [t('السلة', 'Your cart'), t('التوصيل والدفع', 'Delivery & payment'), t('تأكيد الطلب', 'Order confirmation')].forEach((label, i) => {
      const item = document.createElement('li');
      const current = cart ? i === 0 : completed ? i === 2 : i === 1;
      if (current) item.setAttribute('aria-current', 'step');
      const number = document.createElement('span'); number.textContent = String(i + 1);
      item.append(number, document.createTextNode(label)); list.append(item);
    }); nav.append(list); (cart || checkout).prepend(nav);
  }
  if (cart) {
    const empty = cart.querySelector('.no-data');
    if (empty) {
      const link = document.createElement('a'); link.href = '/#madar-categories';
      link.className = 'madar-action'; link.textContent = t('تصفّح القطع', 'Browse parts'); empty.append(document.createElement('br'), link);
    }
    const totals = cart.querySelector('.totals');
    if (totals) {
      const heading = document.createElement('h2'); heading.className = 'madar-summary-title';
      heading.textContent = t('ملخّص طلبك', 'Your order summary'); totals.prepend(heading);
      note(totals, t('الخطوة التالية: التوصيل والدفع', 'Next: delivery & payment'), t('راجع القطع والكميات، ثم اختر عنوان التوصيل. كليك تجريبي ولا يتطلب تحويل أموال.', 'Review your items and quantities, then choose your delivery address. CliQ is a demo; no money transfer is required.'));
    }
    const button = cart.querySelector('.checkout-button');
    if (button) button.textContent = t('متابعة إلى التوصيل والدفع', 'Continue to delivery & payment');
  }
  note(document.querySelector('.product-essential .overview'), t('قبل إضافة القطعة', 'Before adding this part'), t('راجع الوصف والكمية. بيانات القطعة للعرض التعليمي؛ توافقها مع سيارة محددة غير معتمد.', 'Check the description and quantity. This educational catalog does not certify vehicle fitment.'));
  if (completed) note(checkout.querySelector('.page-title'), t('تم تسجيل طلبك التجريبي', 'Your demo order is recorded'), t('افتح تفاصيل الطلب لمراجعة حالة الدفع والقطع. هذا طلب تجريبي ولا يتطلب أموالًا حقيقية.', 'Open the order details below to review your items and payment status. This is a demo order; no real money is required.'));
  if (checkout && !completed) {
    const title = checkout.querySelector('.page-title');
    note(title, t('طلب تجريبي، بخطوات واضحة', 'A demo order, one step at a time'), t('أكمل العنوان، ثم اختر التوصيل وكليك أو PayPal التجريبي. راجع الإجمالي قبل تأكيد الطلب. لن يتم سحب أي مبلغ.', 'Enter your address, choose delivery and demo CliQ or PayPal, then review the total before confirming. No money will be charged.'));
    const steps = checkout.querySelector('.opc');
    if (steps) {
      const sync = () => steps.querySelectorAll('.tab-section').forEach(section => {
        const title = section.querySelector('.step-title'), active = section.classList.contains('active');
        if (title) {
          title.setAttribute('aria-expanded', String(active));
          title.tabIndex = section.classList.contains('allow') ? 0 : -1;
          title.setAttribute('role', 'button');
          title.setAttribute('aria-disabled', String(!section.classList.contains('allow')));
          if (active) title.setAttribute('aria-current', 'step'); else title.removeAttribute('aria-current');
          if (active) document.querySelectorAll('.madar-journey li').forEach((item, index) => {
            if (index === (section.id === 'opc-confirm_order' ? 2 : 1)) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
          });
        }
      });
      steps.addEventListener('keydown', event => {
        if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.allow .step-title')) { event.preventDefault(); event.target.click(); }
      });
      sync(); new MutationObserver(sync).observe(steps, {subtree:true, attributes:true, attributeFilter:['class']});
    }
  }
})();

