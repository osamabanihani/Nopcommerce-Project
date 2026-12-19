(() => {
 const ar=document.documentElement.lang.startsWith('ar');
 const svg=path=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',path);s.append(p);return s};
 document.querySelectorAll('.product-item').forEach(card=>{
  const picture=card.querySelector('.picture'),wish=card.querySelector('.add-to-wishlist-button');if(!picture||picture.querySelector('.mv-card-tools'))return;
  const tools=document.createElement('div');tools.className='mv-card-tools';
  if(wish){wish.setAttribute('aria-label',ar?'أضف للمفضلة':'Add to wishlist');wish.textContent='';wish.append(svg('M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z'));tools.append(wish)}
  const detail=card.querySelector('.product-title a');if(detail){const a=document.createElement('a');a.href=detail.href;a.setAttribute('aria-label',ar?'عرض تفاصيل '+detail.textContent:'View '+detail.textContent);a.append(svg('M8 4h12v12M20 4 4 20'));tools.append(a)}picture.append(tools);
 });
 const review=document.querySelector('.mv-review-disclosure');
 if(review){
  const reveal=()=>{if(['#addreview','#review-form'].includes(location.hash))review.open=true};reveal();addEventListener('hashchange',reveal);
  document.querySelectorAll('a[href="#addreview"]').forEach(a=>a.addEventListener('click',()=>review.open=true));
  if(review.querySelector('.field-validation-error,.validation-summary-errors'))review.open=true;
 }
})();
