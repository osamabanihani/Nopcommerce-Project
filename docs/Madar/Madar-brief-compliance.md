# مطابقة المتطلبات — مدار للساعات (19 ديسمبر 2026)

> ملف التكليف `nopCommerce.docx` لم يُعثر عليه في المسار المذكور ولم تُعَد قراءته؛ المطابقة مبنية على طلب العمل وملاحظات المشروع السابقة. راجعها مع نص التكليف.

| المتطلب | الحالة |
|---|---|
| nopCommerce 5.00.2 و‎.NET 10 وثيم مستقل | مطبّق |
| هوية ساعات مستوحاة في التكوين من صفحة Cartier دون أصولها | مطبّق، والفروقات في Handover |
| أربعة أقسام × 15 ساعة = 60 منتجًا بأسماء وSKU وسعر ومخزون وصورة ومواصفات | مطبّق ومفحوص |
| العربية RTL والإنجليزية LTR، وضع فاتح وداكن، جوال ومكتب | مطبّق ومفحوص في Chromium |
| سلة، مفضلة، مقارنة، مشاركة بالبريد، مراجعات | مطبّق (إرسال البريد الفعلي غير مختبر) |
| كوبونات MADAR10 وMADAR5 دون تراكم، وتوصيل 3 دنانير ومجاني من 100 | مطبّق ومفحوص |
| كليك تجريبي غير مدفوع | مطبّق ومفحوص |
| PayPal Sandbox | الأزرار تظهر؛ لم تُنفَّذ عملية مشتري جديدة |
| مساعد محلي: بحث دلالي، ميزانية وقسم، سياسات، صوت اختياري | مطبّق ومفحوص؛ الميكروفون الحقيقي والنطق غير مختبرين |
| ساعة ثلاثية الأبعاد تفاعلية مع بدائل | كان مطبّقًا ومفحوصًا، ثم أُزيل قسم «اختر ساعتك» من الموقع بطلب صاحب المشروع في 20 ديسمبر 2026. المجسّم المتبقي مرجعي ومحلي فقط |
| عرض PowerPoint، دليل تشغيل، تقرير تحقق، رخص، قاعدة منقحة، حزمة | مرفقة |


## Gift cards update
Three additional virtual gift products (25 / 50 / 100 JOD) are available at /gift-cards. The existing 60 watches are unchanged. Cart redemption and balance lookup are enabled. Purchase, invalid/inactive rejection and redemption were tested: order 21 issues an inactive card; manual activation was performed for the demo test; order 22 redeems 68 JOD from 100 JOD, leaving 32 JOD. New cards require administrator activation. Email delivery was not tested. See Madar-gift-cards.md.
