# Madar Auto | مدار — التسليم النهائي

متجر جامعي للسوق الأردني، مبني على nopCommerce 5.00.2 و.NET 10 وSQL Server. أربعة أقسام و60 منتجًا تعليميًا بصور مستقلة، عربي/إنجليزي، فاتح/داكن، وواجهة متجاوبة.

## التشغيل على جهاز آخر
1. ثبّت .NET SDK 10 وSQL Server 2025. استعد MadarAutoStore.bak باسم MadarAutoStore عبر SSMS، مع اختيار مسارات البيانات المناسبة لجهازك.
2. من جذر المشروع اتبع أوامر البناء أدناه. ملف Start-Madar.ps1 اختياري إذا كانت بيئة PowerShell تسمح بتشغيل السكربتات.
3. اسم SQL الافتراضي localhost ومصادقة Windows. استخدم -Server و-Database عند التشغيل الأول إذا لزم. الأداة تنشئ App_Data/appsettings.json من المثال، ولا تستبدل اتصالًا موجودًا.
4. عند الحاجة نفّذ dotnet dev-certs https --trust بنفسك لتوثيق شهادة التطوير. الإدارة على /Admin.
5. استخدم حساب الإدارة التجريبي المرفق بملف الدخول المحلي، ولا تنشر هذه البيانات على الإنترنت.

## المساعد والصوت
ثبّت Ollama من موقعه الرسمي ثم نفّذ ollama pull embeddinggemma:300m، واترك الخدمة تعمل. المساعد يبحث دلاليًا في الكتالوج مع تصفية الميزانية والقسم، ويجيب من سياسات معتمدة. لا يثبت توافق القطع ولا يشخّص أعطال السيارات.
لقراءة الرد العربي شغّل powershell -File tools/Setup-MadarSpeech.ps1. يتطلب Python وpiper-tts. نموذج الصوت وترخيصه ضمن App_Data/MadarSpeech.
المايك اختياري ويحتاج إذن المستخدم ومتصفحًا يدعم SpeechRecognition. راجع النص قبل الإرسال. الكتابة متاحة دائمًا. لم يشمل الاختبار الآلي التقاطًا حيًا للمايك.

## الدفع والخصومات
كليك محاكاة دون اتصال بالبنوك، وتبقى طلباته غير مدفوعة. PayPal Sandbox تكامل تجريبي فعلي: نجح الطلب #7 بإجمالي 9 JOD وتحصيل 12.69 USD من رصيد مشتري وهمي، وحالته Paid.
مفاتيح PayPal وكلمات مرور SMTP مستبعدة من قاعدة التسليم. لإعادة اختبار PayPal أدخل Client ID وSecret وMerchant ID الخاصة بـSandbox في الإدارة، وأبقِ Use Sandbox مفعّلًا. استخدم Sandbox Personal للمشتري فقط، دون بطاقة حقيقية.
تحويل PayPal تعليمي ثابت: 1 USD = 0.709 JOD. التحويل محصور في Sandbox، وتبقى أسعار المتجر وكليك بالدينار. الإنتاج يحتاج إعدادًا مستقلًا وwebhook عامًا. الإشعارات الخارجية غير متاحة على localhost.
MADAR10 خصم 10% وMADAR5 خصم 5 JOD. يختار المتجر الأكبر دون تراكم. الشحن التجريبي 3 JOD ومجاني من 100 JOD.

## البيانات والحقوق
الصور توضيحية مولدة، والأسعار والمخزون والرموز تعليمية. توافق القطع التجارية مع السيارات غير معتمد. فيديو الهيرو من Pexels ويتطلب إنترنت مع بديل محلي. المصادر والتراخيص في docs/Madar.
حافظ على رابط Powered by nopCommerce والتراخيص. لا تشغّل Initialize-Madar بعد استعادة قاعدة التسليم؛ فهي أداة إعادة تهيئة قد تستبدل إعدادات مخصصة.

## محتويات التسليم
مصدر المشروع، قاعدة بيانات منقحة، العرض المحدّث، دليل العرض، مطابقة البريف وتقارير التحقق. لا تشمل الحزمة مفاتيح PayPal أو مجلد Gmail المحلي أو مفاتيح حماية بيانات الجهاز الأصلي.

## أوامر البناء والتشغيل المباشرة
انسخ src/Presentation/Nop.Web/App_Data/appsettings.Madar.example.json إلى appsettings.json في المجلد نفسه، ثم اضبط اسم القاعدة والخادم إذا لزم. نفّذ من جذر المشروع:

```powershell
dotnet build src/Presentation/Nop.Web/Nop.Web.csproj -v:minimal
```
ثم نفّذ لكل إضافة CliqDemo وPayPalCommerce وFixedByWeightByTotal أمر البناء المناسب مع تعيين SolutionDir إلى المسار المطلق لمجلد src، مثل:

```powershell
dotnet build src/Plugins/Nop.Plugin.Payments.PayPalCommerce/Nop.Plugin.Payments.PayPalCommerce.csproj -p:BuildProjectReferences=false -p:SolutionDir=C:/YourFolder/MadarAuto/src/
```
استبدل المسار باسم المشروع الفعلي. توجد الأسماء الثلاثة كاملة داخل tools/Start-Madar.ps1 ويمكن قراءتها دون تنفيذ السكربت. ثم:

```powershell
dotnet run --no-build --no-launch-profile --project src/Presentation/Nop.Web/Nop.Web.csproj --urls https://localhost:61484
```
