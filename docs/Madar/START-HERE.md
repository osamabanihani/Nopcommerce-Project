# ابدأ من هنا — مدار للساعات / Start here

متجر ساعات تعليمي على nopCommerce 5.00.2 و‎.NET 10. لا بيع ولا تحويل أموال حقيقي.

## التشغيل / Run
1. استرجع `MadarAutoStore.bak` إلى SQL Server باسم `MadarAutoStore`.
2. فك `MadarAuto-source.zip`.
3. شغّل من مجلد المشروع:

```powershell
powershell -ExecutionPolicy Bypass -File tools\Start-Madar.ps1
```

4. المتجر: https://localhost:61484/ — بيانات مدير العرض في `ADMIN-DEMO.txt` داخل حزمة التسليم.

إذا لم يوجد `App_Data/appsettings.json` ينشئه السكربت من المثال المرفق (Integrated Security على `localhost`).

## متطلبات اختيارية
- **المساعد الذكي:** Ollama مع `embeddinggemma:300m` على المنفذ 11434. بدونه تظهر رسالة واضحة وتبقى إجابات السياسات تعمل.
- **قراءة الردود بالعربية:** `powershell -File tools\Setup-MadarSpeech.ps1` (يثبّت piper-tts). بدونه يبقى الرد مكتوبًا.
- **PayPal:** أدخل بيانات Sandbox الخاصة بك من لوحة الإدارة. أزيلت من قاعدة التسليم. لا تستخدم بطاقة حقيقية.

## لا تفعل
لا تشغّل `tools/Initialize-Madar.ps1` على قاعدة التسليم؛ هو لتهيئة متجر فارغ فقط (فُحصت صياغته ولم يُشغَّل بعد تعديله).

## مراجع
`Madar-Watches-Handover.md` · `Madar-brief-compliance.md` · `Madar-verification-report.md` · `Madar-assets-and-licences.md`
