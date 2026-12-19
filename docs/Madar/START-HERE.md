# ابدأ من هنا — مدار

هذه حزمة عرض جامعي محلي. تتضمن المصدر وقاعدة البيانات والعرض، ولا تتضمن مفاتيح PayPal الخاصة.

## الملفات
- MadarAuto-source.zip: فكّه لتحصل على مجلد MadarAuto.
- MadarAutoStore.bak: نسخة SQL Server 2025 منقحة، تشمل الكتالوج والطلب #7 المدفوع تجريبيًا.
- MadarAuto-Final-Presentation.pptx: 6 شرائح بصور النسخة الأخيرة وPayPal، مع ملاحظات تقديم عربية.
- Madar-presentation-script.md: نص العرض وترتيب العرض المباشر.
- Madar-brief-compliance.md: مطابقة متطلبات البريف وحدود المشروع.
- verification: نتائج الصور والمساعد والدفع وفحص الحزمة.

## التشغيل
المتطلبات: Windows، .NET SDK 10، SQL Server 2025، ومتصفح حديث. استعد قاعدة البيانات على جهاز العرض باسم MadarAutoStore عبر SSMS واختر مسارات البيانات المناسبة. لا تستبدل قاعدة موجودة فيها بيانات تهمك.
انسخ App_Data/appsettings.Madar.example.json إلى appsettings.json داخل src/Presentation/Nop.Web، ثم اضبط الاتصال عند الحاجة. الافتراضي localhost مع مصادقة Windows وقاعدة MadarAutoStore.
من جذر MadarAuto نفّذ أوامر PowerShell التالية. أول أمر يحدد المسار من موقعك الحالي، فلا يلزم أن يطابق مسار الجهاز الأصلي:

```powershell
$madarSourceRoot=(Resolve-Path ./src).Path.Replace('\','/')+'/'
dotnet build src/Presentation/Nop.Web/Nop.Web.csproj -v:minimal
dotnet build src/Plugins/Nop.Plugin.Payments.CliqDemo/Nop.Plugin.Payments.CliqDemo.csproj -p:BuildProjectReferences=false "-p:SolutionDir=$madarSourceRoot" -v:minimal
dotnet build src/Plugins/Nop.Plugin.Shipping.FixedByWeightByTotal/Nop.Plugin.Shipping.FixedByWeightByTotal.csproj -p:BuildProjectReferences=false "-p:SolutionDir=$madarSourceRoot" -v:minimal
dotnet build src/Plugins/Nop.Plugin.Payments.PayPalCommerce/Nop.Plugin.Payments.PayPalCommerce.csproj -p:BuildProjectReferences=false "-p:SolutionDir=$madarSourceRoot" -v:minimal
dotnet run --no-build --no-launch-profile --project src/Presentation/Nop.Web/Nop.Web.csproj --urls https://localhost:61484
```

إذا احتاج الجهاز توثيق شهادة التطوير، نفّذ dotnet dev-certs https --trust بنفسك. افتح https://localhost:61484/ والإدارة /Admin. لا تشغّل تثبيت متجر جديد بعد استعادة القاعدة ولا تشغّل Initialize-Madar على قاعدة التسليم.
ملف tools/Start-Madar.ps1 اختياري عندما تسمح بيئتك بتشغيل السكربتات؛ الأوامر أعلاه لا تحتاج تشغيله.

## الذكاء الاصطناعي
ثبّت Ollama ثم شغّل ollama pull embeddinggemma:300m واترك الخدمة تعمل. قراءة الرد العربي تحتاج Python وpiper-tts، وإعدادها موثق داخل README-MADAR.md. المايك اختياري حسب دعم المتصفح وإذن المستخدم. الكتابة تعمل دون مايك.

## PayPal
إعادة الاختبار على جهاز جديد تحتاج إدخال Client ID وSecret وMerchant ID الخاصة بـSandbox في إعدادات PayPal بالإدارة. حساب المشتري Sandbox Personal، والرصيد وهمي. لا تستخدم بطاقة حقيقية. كليك يعمل كمحاكاة ويبقى غير مدفوع. الطلب #7 يثبت نجاح PayPal السابق: 9 JOD = 12.69 USD، وحالته Paid.

## حدود العرض
الصور والمواصفات والأسعار والمخزون تعليمية، والتوافق غير معتمد. الفيديو يحتاج إنترنت وله بديل محلي. لا توجد مدفوعات حقيقية. التحقق من webhook عام والإنتاج خارج نطاق النسخة الجامعية. لا تنشر حساب الإدارة التجريبي أو الحزمة على خادم عام.
