/* Shared chat UI for the floating and full-page assistants. Audio starts only after consent. */
(() => {
 const ar=document.documentElement.lang.startsWith('ar'),t=(a,e)=>ar?a:e;
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let activeRecognition=null,activeSpeech=null,activeAudio=null,activeAudioUrl=null,speechRequest=null;
 function stopSpeech(){if(speechRequest){speechRequest.abort();speechRequest=null}if(activeAudio){activeAudio.pause();activeAudio=null}if(activeAudioUrl){URL.revokeObjectURL(activeAudioUrl);activeAudioUrl=null}if('speechSynthesis' in window)speechSynthesis.cancel();if(activeSpeech){activeSpeech.textContent=t('اسمع الرد','Listen to reply');activeSpeech.setAttribute('aria-pressed','false');activeSpeech=null}}
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
 const icon=(kind)=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',kind==='mic'?'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-6-4v1a6 6 0 0 0 12 0v-1M12 18v4m-4 0h8':'m5 12 14-7-5 14-3-6-6-1Zm6 1 8-8');svg.append(p);return svg};
 function setup(form,out){
  if(!form||!out)return;
  const query=form.querySelector('[name=query]'),panel=form.closest('.madar-help-panel'),full=form.id==='madar-assistant-form';
  form.classList.add('madar-chat-form');out.classList.add('madar-chat-log');out.setAttribute('role','log');out.setAttribute('aria-label',t('المحادثة','Conversation'));out.setAttribute('aria-live','polite');out.replaceChildren();
  if(full)form.before(out);
  const originalSend=form.querySelector('button[type=submit]'),send=originalSend||form.querySelector('button');
  send.textContent=t('إرسال','Send');send.setAttribute('type','submit');send.className='madar-chat-send';send.append(icon('send'));
  const greeting=make('div','madar-chat-bubble madar-chat-bubble--assistant',t('أهلًا، شو الساعة اللي بتدور عليها؟ أو اسألني عن التوصيل.','Hi. What watch are you looking for? You can also ask about delivery.'));out.append(greeting);
  const quick=make('div','madar-chat-suggestions');
  [t('ساعة كلاسيكية بحدود ٢٠٠ دينار','Classic watch under 200 JOD'),t('كم تكلفة التوصيل؟','How much is delivery?'),t('كيف أستخدم الكوبون؟','How do I use a coupon?')].forEach(text=>{const b=make('button','',text);b.type='button';b.addEventListener('click',()=>{query.value=text;query.focus()});quick.append(b)});out.after(quick);
  const options=make('details','madar-chat-options'),summary=make('summary','',t('ميزانية أو قسم محدد؟','Budget or category?'));options.append(summary);
  const optionFields=make('div','madar-chat-option-fields');
  for(const name of ['budget','category']){
   const input=form.querySelector('[name='+name+']');if(!input)continue;
   const label=form.querySelector('label[for="'+input.id+'"]');const wrap=make('div','');
   if(label){if(label.contains(input))label.removeChild(input);wrap.append(label)}wrap.append(input);optionFields.append(wrap);
  }
  options.append(optionFields);
  const composer=make('div','madar-chat-composer');query.rows=2;query.placeholder=t('اكتب سؤالك أو استخدم الميكروفون…','Type a question or use the microphone…');query.setAttribute('aria-label',t('رسالتك لمساعد مدار','Message Madar assistant'));
  const oldLabel=form.querySelector('label[for="'+query.id+'"]');if(oldLabel)oldLabel.classList.add('madar-sr-only');
  const tools=make('div','madar-chat-tools'),mic=make('button','madar-chat-mic');mic.type='button';mic.append(icon('mic'),make('span','',t('احكي','Speak')));mic.setAttribute('aria-label',t('التحدث إلى مساعد مدار','Speak to Madar assistant'));mic.setAttribute('aria-pressed','false');tools.append(mic,send);composer.append(query,tools);
  // Keep antiforgery/language hidden inputs; replace only the visible form layout.
  const hidden=[...form.querySelectorAll('input[type=hidden]')];form.replaceChildren(...hidden,options,composer);
  const status=make('p','madar-chat-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');form.append(status);
  const consent=make('div','madar-chat-consent');consent.hidden=true;
  consent.append(make('p','',t('عند التسجيل قد يرسل المتصفح صوتك لخدمة التعرف على الكلام. لا نخزّن تسجيلًا في المتجر. راجع النص قبل إرساله.','Your browser may send audio to its speech recognition service. The store does not save a recording. Review the text before sending.')));
  const consentActions=make('div',''),start=make('button','',t('ابدأ التسجيل','Start recording')),cancel=make('button','',t('إلغاء','Cancel'));start.type=cancel.type='button';consentActions.append(start,cancel);consent.append(consentActions);form.append(consent);
  let recognition=null,listening=false,request=null,timer=null,base='',confirmed='',voiceAccepted=false,recognitionFailed=false;
  const resetMic=()=>{listening=false;mic.classList.remove('is-listening');mic.setAttribute('aria-pressed','false');mic.lastChild.textContent=t('احكي','Speak');clearTimeout(timer)};
  const stop=()=>{if(recognition){recognition.abort();recognition=null}resetMic();if(request){request.abort();request=null}if(activeSpeech)stopSpeech();consent.hidden=true};
  if(!Recognition){mic.disabled=true;status.textContent=t('الإدخال الصوتي غير مدعوم هنا. تقدر تكتب رسالتك.','Voice input is not supported here. You can type your message.');mic.title=status.textContent}
  const record=()=>{
   consent.hidden=true;if(activeRecognition)activeRecognition.abort();if(activeSpeech)stopSpeech();
   try{
    recognition=new Recognition();activeRecognition=recognition;recognition.lang=ar?'ar-JO':'en-US';recognition.continuous=false;recognition.interimResults=true;recognition.maxAlternatives=1;base=query.value.trim();confirmed='';recognitionFailed=false;
    recognition.onstart=()=>{listening=true;mic.classList.add('is-listening');mic.setAttribute('aria-pressed','true');mic.lastChild.textContent=t('إيقاف','Stop');status.textContent=t('عم بسمعك… اضغط إيقاف لما تخلص.','Listening… press Stop when you finish.');timer=setTimeout(()=>recognition?.stop(),30000)};
    recognition.onresult=event=>{let interim='';for(let i=event.resultIndex;i<event.results.length;i++){const text=event.results[i][0].transcript;if(event.results[i].isFinal)confirmed+=' '+text;else interim+=' '+text}query.value=[base,confirmed,interim].join(' ').replace(/\s+/g,' ').trim().slice(0,500)};
    recognition.onerror=e=>{recognitionFailed=true;status.textContent=e.error==='not-allowed'?t('إذن الميكروفون مرفوض. اسمح به من إعدادات الموقع أو اكتب رسالتك.','Microphone permission was denied. Allow it in site settings or type your message.'):e.error==='no-speech'?t('ما التقطت كلامًا. جرّب مرة ثانية أو اكتب.','No speech was detected. Try again or type.'):e.error==='aborted'?'':t('التعرف الصوتي غير متاح الآن. استخدم الكتابة.','Speech recognition is unavailable now. Please type.');resetMic()};
    recognition.onend=()=>{resetMic();activeRecognition=null;if(!recognitionFailed&&query.value.trim())status.textContent=t('راجع النص وعدّله، ثم اضغط إرسال.','Review and edit the text, then press Send.')};recognition.start();
   }catch{resetMic();status.textContent=t('تعذر تشغيل الميكروفون. استخدم الكتابة.','Could not start the microphone. Please type.')}
  };
  mic.addEventListener('click',()=>{if(listening){recognition.stop();return}if(voiceAccepted)record();else{consent.hidden=false;start.focus()}});
  start.addEventListener('click',()=>{voiceAccepted=true;record()});cancel.addEventListener('click',()=>{consent.hidden=true;mic.focus()});
  if(panel)panel.addEventListener('madar:close',stop);window.addEventListener('pagehide',stop);
  function readButton(text){
   if(!ar&&!('speechSynthesis' in window))return null;
   const b=make('button','madar-chat-listen',t('اسمع الرد','Listen to reply'));b.type='button';b.setAttribute('aria-pressed','false');
   b.addEventListener('click',async()=>{
    if(activeSpeech===b){stopSpeech();return}
    if(activeRecognition)activeRecognition.abort();stopSpeech();activeSpeech=b;status.textContent='';
    b.setAttribute('aria-pressed','true');
    if(ar){
     b.textContent='تجهيز الصوت… اضغط للإلغاء';
     const body=new FormData();body.set('text',text.slice(0,1000));body.set('__RequestVerificationToken',form.querySelector('[name=__RequestVerificationToken]').value);
     const controller=new AbortController();speechRequest=controller;
     try{
      const response=await fetch('/madar/speech',{method:'POST',body,signal:controller.signal});if(!response.ok)throw new Error('speech unavailable');const blob=await response.blob();if(activeSpeech!==b)return;
      activeAudioUrl=URL.createObjectURL(blob);activeAudio=new Audio(activeAudioUrl);activeAudio.onended=stopSpeech;activeAudio.onerror=()=>{status.textContent='تعذّر تشغيل الصوت. الرد المكتوب متاح.';stopSpeech()};b.textContent='إيقاف القراءة';await activeAudio.play();
     }catch(e){if(e.name!=='AbortError')status.textContent='القراءة الصوتية غير متاحة الآن. الرد مكتوب بالمحادثة.';if(activeSpeech===b)stopSpeech()}
     finally{if(speechRequest===controller)speechRequest=null}
     return;
    }
    const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('en'));
    if(!voice){status.textContent='No English voice is available on this device. The written reply is available.';stopSpeech();return}
    const speech=new SpeechSynthesisUtterance(text);speech.voice=voice;speech.lang=voice.lang;speech.rate=1;b.textContent='Stop reading';speech.onend=stopSpeech;speech.onerror=stopSpeech;speechSynthesis.speak(speech);
   });return b;
  }
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!form.reportValidity())return;if(listening){recognition.stop();status.textContent=t('راجع النص قبل الإرسال.','Review the transcript before sending.');return}
   if(request)return;const message=query.value.trim();if(message.length<3)return;quick.hidden=true;
   out.append(make('div','madar-chat-bubble madar-chat-bubble--user',message));query.value='';
   const bubble=make('div','madar-chat-bubble madar-chat-bubble--assistant');const content=make('p','',t('أبحث لك…','Looking that up…'));bubble.append(content);out.append(bubble);out.setAttribute('aria-busy','true');send.disabled=true;mic.disabled=true;status.textContent='';
   request=new AbortController();const timeout=setTimeout(()=>request?.abort(),90000);const data=new FormData(form);data.set('query',message);
   try{
    const response=await fetch(form.action,{method:'POST',body:data,signal:request.signal});const answer=await response.json().catch(()=>({}));if(!response.ok)throw new Error(answer.message||'');content.textContent=answer.message||t('ما لقيت إجابة. جرّب سؤالًا أوضح.','No answer found. Try a more specific question.');
    const products=make('div','madar-chat-products');for(const p of answer.products||[]){const link=make('a','madar-chat-product');link.href=p.url;const image=make('img','');image.src=p.image;image.alt=p.name;image.width=image.height=64;const info=make('span','');info.append(make('strong','',p.name),make('small','',p.price));link.append(image,info);products.append(link)}bubble.append(products);
    const read=readButton(content.textContent);if(read)bubble.append(read);
   }catch(error){content.textContent=(error.name==='Error'&&error.message)||t('تعذر الرد الآن. حاول مرة ثانية.','Could not get a reply. Please try again.');query.value=message}
   finally{clearTimeout(timeout);request=null;send.disabled=false;mic.disabled=!Recognition;out.removeAttribute('aria-busy');while(out.children.length>20)out.firstElementChild.remove();bubble.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
  });
  query.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}});
 }
 setup(document.getElementById('madar-help-form'),document.getElementById('madar-help-result'));
 setup(document.getElementById('madar-assistant-form'),document.getElementById('madar-ai-result'));
})();
