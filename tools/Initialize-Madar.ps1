param([string]$Server='localhost',[string]$Database='MadarAutoStore',[string]$ProjectRoot='')
if(!$ProjectRoot){$ProjectRoot=if($PSScriptRoot){Split-Path $PSScriptRoot -Parent}else{Join-Path $PWD 'work/MadarAuto'}}
$ErrorActionPreference='Stop'
$connection = [System.Data.SqlClient.SqlConnection]::new("Server=$Server;Database=$Database;Integrated Security=True;TrustServerCertificate=True")
$connection.Open()
$transaction = $connection.BeginTransaction()
function Query([string]$Sql, [hashtable]$Params = @{}) {
    $command = $connection.CreateCommand(); $command.Transaction = $transaction; $command.CommandText = $Sql
    foreach ($key in $Params.Keys) { $value = $Params[$key]; if ($null -eq $value) { $value = [DBNull]::Value }; $null = $command.Parameters.AddWithValue("@$key", $value) }
    $table = [System.Data.DataTable]::new(); $reader = $command.ExecuteReader()
    try { $table.Load($reader) } finally { $reader.Dispose(); $command.Dispose() }
    return ,$table
}
$schemas = @{}
function InsertRow([string]$Table, [hashtable]$Values) {
    if (!$schemas.ContainsKey($Table)) {
        $schemas[$Table] = Query 'SELECT c.name,t.name AS datatype,c.is_nullable FROM sys.columns c JOIN sys.types t ON c.user_type_id=t.user_type_id WHERE c.object_id=OBJECT_ID(@table) AND c.is_identity=0 AND c.is_computed=0' @{table=$Table}
    }
    $all = @{}
    foreach ($column in $schemas[$Table].Rows) {
        if ($Values.ContainsKey($column.name)) { $all[$column.name] = $Values[$column.name] }
        elseif (!$column.is_nullable) {
            $all[$column.name] = switch ($column.datatype) {
                { $_ -in 'datetime','datetime2','date' } { [DateTime]::UtcNow; break }
                'uniqueidentifier' { [Guid]::NewGuid(); break }
                { $_ -in 'nvarchar','varchar','nchar','char','text','ntext' } { ''; break }
                default { 0 }
            }
        }
    }
    $names = @($all.Keys)
    $columns = ($names | ForEach-Object { "[$_]" }) -join ','
    $parameters = ($names | ForEach-Object { "@$_" }) -join ','
    $result = Query "INSERT INTO [$Table] ($columns) OUTPUT INSERTED.Id VALUES ($parameters)" $all
    return [int]$result.Rows[0][0]
}
function Setting([string]$Name,[string]$Value) {
    $null = Query 'IF EXISTS(SELECT 1 FROM Setting WHERE Name=@name AND StoreId=0) UPDATE Setting SET Value=@value WHERE Name=@name AND StoreId=0 ELSE INSERT INTO Setting(Name,Value,StoreId) VALUES(@name,@value,0)' @{name=$Name.ToLowerInvariant();value=$Value}
}
function Localize([string]$Group,[int]$Id,[string]$Key,[string]$Value,[int]$LanguageId=$script:arabicId) {
    $null = Query 'IF EXISTS(SELECT 1 FROM LocalizedProperty WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang) UPDATE LocalizedProperty SET LocaleValue=@value WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang ELSE INSERT INTO LocalizedProperty(EntityId,LocaleKeyGroup,LocaleKey,LocaleValue,LanguageId) VALUES(@id,@grp,@key,@value,@lang)' @{id=$Id;grp=$Group;key=$Key;value=$Value;lang=$LanguageId}
}
function Resource([string]$Name,[string]$Value,[int]$LanguageId) {
    $null = Query 'IF EXISTS(SELECT 1 FROM LocaleStringResource WHERE ResourceName=@name AND LanguageId=@lang) UPDATE LocaleStringResource SET ResourceValue=@value WHERE ResourceName=@name AND LanguageId=@lang ELSE INSERT INTO LocaleStringResource(ResourceName,ResourceValue,LanguageId) VALUES(@name,@value,@lang)' @{name=$Name;value=$Value;lang=$LanguageId}
}
function Slug([string]$Entity,[int]$Id,[string]$Value) {
    $null = Query 'IF NOT EXISTS(SELECT 1 FROM UrlRecord WHERE EntityId=@id AND EntityName=@entity AND LanguageId=0) INSERT INTO UrlRecord(EntityId,EntityName,Slug,IsActive,LanguageId) VALUES(@id,@entity,@slug,1,0)' @{id=$Id;entity=$Entity;slug=$Value}
}
function Topic([string]$SystemName,[string]$Title,[string]$Body,[string]$TitleAr,[string]$BodyAr) {
    $result = Query 'SELECT Id FROM Topic WHERE SystemName=@name' @{name=$SystemName}
    if ($result.Rows.Count) { $id=[int]$result.Rows[0][0]; $null=Query 'UPDATE Topic SET Title=@title,Body=@body,Published=1 WHERE Id=@id' @{title=$Title;body=$Body;id=$id} }
    else { $id=InsertRow 'Topic' @{SystemName=$SystemName;Title=$Title;Body=$Body;Published=1;TopicTemplateId=1;IncludeInSitemap=1} }
    Localize 'Topic' $id 'Title' $TitleAr; Localize 'Topic' $id 'Body' $BodyAr
    Slug 'Topic' $id $SystemName.ToLowerInvariant()
}
try {
$script:arabicId=[int](Query "SELECT TOP 1 Id FROM Language WHERE UniqueSeoCode='ar'").Rows[0][0]
$null=Query "UPDATE Store SET Name=N'Madar Auto | مدار',CompanyName=N'Madar Auto | مدار',DefaultTitle=N'Madar Auto | مدار',HomepageTitle=N'قطع غيار السيارات في الأردن',HomepageDescription=N'فلاتر وفرامل وقطع تعليق وكهرباء للسيارات'; UPDATE Currency SET Published=CASE WHEN CurrencyCode='JOD' THEN 1 ELSE 0 END; UPDATE Currency SET Rate=1,CustomFormatting='0.000 JOD' WHERE CurrencyCode='JOD';"
Setting 'storeinformationsettings.defaultstoretheme' 'Madar'
$categories=@(
@{slug='filters';en='Filters';ar='الفلاتر';description='Oil, air and cabin filtration.';arabic='فلاتر الزيت والهواء والمقصورة.'},
@{slug='brakes';en='Brakes';ar='الفرامل';description='Braking system service parts.';arabic='قطع صيانة أنظمة الفرامل.'},
@{slug='suspension-steering';en='Suspension & steering';ar='التعليق والتوجيه';description='Suspension and steering service parts.';arabic='قطع صيانة نظام التعليق والتوجيه.'},
@{slug='electrical-lighting';en='Electrical & lighting';ar='الكهرباء والإضاءة';description='Electrical and lighting service parts.';arabic='قطع كهرباء وإضاءة السيارات.'})
$order=0
foreach($c in $categories){
$result=Query "SELECT c.Id FROM Category c JOIN UrlRecord u ON u.EntityId=c.Id AND u.EntityName='Category' WHERE u.Slug=@slug" @{slug=$c.slug}
if($result.Rows.Count){$id=[int]$result.Rows[0][0]}else{$id=InsertRow 'Category' @{Name=$c.en;Description=$c.description;CategoryTemplateId=1;PageSize=12;PageSizeOptions='12,24,48';AllowCustomersToSelectPageSize=1;Published=1;ShowOnHomepage=1;DisplayOrder=$order;PriceRangeFiltering=1}}
Localize 'Category' $id 'Name' $c.ar
Localize 'Category' $id 'Description' $c.arabic
Slug 'Category' $id $c.slug
$order++
}
Topic 'AboutUs' 'About Madar' '<p>Madar is an educational automotive parts store for Jordan. Confirm part compatibility before ordering.</p>' 'عن مدار' '<p>مدار متجر تعليمي لقطع غيار السيارات موجّه للسوق الأردني. تحقق من توافق القطعة قبل الطلب.</p>'
Topic 'ShippingInfo' 'Shipping & returns' '<p>Shipping and return terms will be confirmed before checkout is enabled.</p>' 'الشحن والإرجاع' '<p>سيتم تحديد شروط الشحن والإرجاع قبل تفعيل إتمام الطلب.</p>'
Resource 'Account.MyAccount' 'حسابي' $script:arabicId
Resource 'Account.CustomerOrders' 'طلباتي' $script:arabicId
Resource 'Account.CustomerAddresses' 'عناويني' $script:arabicId
Resource 'ShoppingCart' 'سلة التسوق' $script:arabicId
Resource 'Wishlist' 'المفضلة' $script:arabicId
Resource 'Search' 'البحث' $script:arabicId
Resource 'Sitemap' 'خريطة الموقع' $script:arabicId
Resource 'Footer.Information' 'المعلومات' $script:arabicId
Resource 'Footer.CustomerService' 'خدمة العملاء' $script:arabicId
Resource 'Footer.MyAccount' 'حسابي' $script:arabicId
Resource 'PageTitle.ContactUs' 'تواصل معنا' $script:arabicId
Resource 'PageTitle.NewProducts' 'وصل حديثًا' $script:arabicId
Resource 'Products.NewProducts' 'وصل حديثًا' $script:arabicId
Resource 'Products.Compare.List' 'مقارنة المنتجات' $script:arabicId
Resource 'Products.RecentlyViewedProducts' 'شاهدتها مؤخرًا' $script:arabicId
Resource 'ContactUs' 'تواصل معنا' $script:arabicId
Resource 'News' 'الأخبار' $script:arabicId
Resource 'Blog' 'المدونة' $script:arabicId

foreach($d in @(@{code='MADAR10';name='Madar 10 percent';percent=1;value=10;amount=0},@{code='MADAR5';name='Madar 5 JOD';percent=0;value=0;amount=5})) {
if(!(Query 'SELECT Id FROM Discount WHERE CouponCode=@code' @{code=$d.code}).Rows.Count){$null=InsertRow 'Discount' @{Name=$d.name;CouponCode=$d.code;DiscountTypeId=20;UsePercentage=$d.percent;DiscountPercentage=$d.value;DiscountAmount=$d.amount;RequiresCouponCode=1;IsActive=1;LimitationTimes=1;IsCumulative=0}}
}
$jodId=[int](Query "SELECT TOP 1 Id FROM Currency WHERE CurrencyCode='JOD'").Rows[0][0]
Setting 'currencysettings.primarystorecurrencyid' "$jodId"
Setting 'currencysettings.primaryexchangeratecurrencyid' "$jodId"
Setting 'catalogsettings.homepageproductsnumber' '8'
Setting 'shoppingcartsettings.showdiscountbox' 'True'


$catalog=Get-Content (Join-Path $ProjectRoot 'store-data/catalog.json') -Raw -Encoding utf8 | ConvertFrom-Json
$idx=0
foreach($p in $catalog.products){
$r=Query 'SELECT Id FROM Product WHERE Sku=@sku' @{sku=$p.sku}
if($r.Rows.Count){$id=[int]$r.Rows[0][0]}else{
$id=InsertRow 'Product' @{Name=$p.name;Sku=$p.sku;ProductTypeId=5;VisibleIndividually=1;ProductTemplateId=1;ShortDescription=$p.descriptionEn;FullDescription=$p.descriptionEn;Published=1;ShowOnHomepage=($idx % 16 -in @(0,4,8));AllowCustomerReviews=1;IsShipEnabled=1;IsTaxExempt=1;ManageInventoryMethodId=1;StockQuantity=25;DisplayStockAvailability=1;OrderMinimumQuantity=1;OrderMaximumQuantity=10;Price=[decimal]$p.price;Weight=[decimal]0.5;DisplayOrder=$idx}
}
$null=Query 'UPDATE Product SET ShortDescription=@short,FullDescription=@full WHERE Id=@id' @{id=$id;short=$p.descriptionEn;full=$p.descriptionEn}
Localize 'Product' $id 'Name' $p.nameAr
Localize 'Product' $id 'ShortDescription' $p.descriptionAr
Localize 'Product' $id 'FullDescription' $p.descriptionAr
Slug 'Product' $id $p.sku.ToLowerInvariant()
$catid=[int](Query "SELECT EntityId FROM UrlRecord WHERE EntityName='Category' AND Slug=@slug" @{slug=$p.category}).Rows[0][0]
if(!(Query 'SELECT Id FROM Product_Category_Mapping WHERE ProductId=@id AND CategoryId=@cat' @{id=$id;cat=$catid}).Rows.Count){$null=InsertRow 'Product_Category_Mapping' @{ProductId=$id;CategoryId=$catid;DisplayOrder=$idx}}
$idx++
}


Setting 'paymentsettings.activepaymentmethodsystemnames' 'Payments.CliqDemo'
Setting 'paymentsettings.bypasspaymentmethodselectionifonlyone' 'False'
Setting 'shippingsettings.activeshippingratecomputationmethodsystemnames' 'Shipping.FixedByWeightByTotal'
Setting 'shippingsettings.freeshippingoverxenabled' 'True'
Setting 'shippingsettings.freeshippingoverxvalue' '100'
Setting 'shippingsettings.freeshippingoverxincludingtax' 'True'
Setting 'shippingratecomputationmethod.fixedbyweightbytotal.isfixedrate' 'True'
foreach($r in (Query 'SELECT Id FROM ShippingMethod').Rows){
$sid=[int]$r[0]
Setting "ShippingRateComputationMethod.FixedByWeightByTotal.Rate.ShippingMethodId$sid" '3'
}
$null=Query "UPDATE ShippingMethod SET Name='Jordan delivery (demo)',Description='Educational delivery simulation: 2-4 working days' WHERE Id=1; UPDATE Country SET AllowsShipping=CASE WHEN TwoLetterIsoCode='JO' THEN 1 ELSE 0 END;"
Localize 'ShippingMethod' 1 'Name' 'توصيل الأردن (تجريبي)'
Resource 'Plugins.Payment.CliqDemo.PaymentMethodDescription' 'كليك — عرض تعليمي بدون تحويل أموال' $script:arabicId

Setting 'ordersettings.termsofserviceonshoppingcartpage' 'False'
Setting 'ordersettings.termsofserviceonorderconfirmpage' 'False'
Setting 'fixedbyweightbytotalsettings.shippingbyweightbytotalenabled' 'False'

$seed=Get-Content (Join-Path $ProjectRoot 'store-data/localization/ar-JO.json') -Raw -Encoding utf8 | ConvertFrom-Json
foreach($prop in $seed.PSObject.Properties){Resource $prop.Name ([string]$prop.Value) $script:arabicId}
$menuTitles=@{'Home page'='الرئيسية';'New products'='وصل حديثًا';'Search'='البحث';'My account'='حسابي';'Blog'='المدونة';'Contact us'='تواصل معنا';'Information'='المعلومات';'Customer service'='خدمة العملاء';'Sitemap'='خريطة الموقع';'Privacy notice'='الخصوصية';'Conditions of Use'='شروط الاستخدام';'Recently viewed products'='شاهدتها مؤخرًا';'Compare products list'='مقارنة القطع';'Orders'='طلباتي';'Addresses'='عناويني';'Shopping cart'='سلة التسوق';'Wishlist'='المفضلة';'Apply for vendor account'='التسجيل كمورّد'}
foreach($r in (Query 'SELECT Id,Title FROM MenuItem').Rows){if($menuTitles.ContainsKey([string]$r.Title)){Localize 'MenuItem' ([int]$r.Id) 'Title' $menuTitles[[string]$r.Title]}}
foreach($r in (Query 'SELECT Id,Name FROM Menu').Rows){if($menuTitles.ContainsKey([string]$r.Name)){Localize 'Menu' ([int]$r.Id) 'Name' $menuTitles[[string]$r.Name]}}
Topic 'ShippingInfo' 'Shipping & returns' '<p>Educational store: no real shipments or payments. Demo delivery within Jordan costs 3 JOD, free from 100 JOD. Illustrative delivery time: 2–4 working days. No commercial warranty or return service is offered by this demonstration.</p>' 'الشحن والإرجاع' '<p>المتجر تعليمي ولا ينفذ شحنات أو دفعات حقيقية. التوصيل التجريبي داخل الأردن 3 دنانير، ومجاني من 100 دينار. المدة التوضيحية 2–4 أيام عمل. لا يقدم هذا العرض ضمانًا أو خدمة استرجاع تجارية.</p>'
Topic 'PrivacyInfo' 'Privacy notice' '<p>This local educational store saves account details, demo addresses and orders in its local database. Use fictitious details for testing. The AI assistant runs locally via Ollama; do not enter personal or financial information. No banking details are collected by the CliQ simulation.</p>' 'الخصوصية' '<p>يحفظ هذا المتجر التعليمي بيانات الحساب والعناوين والطلبات التجريبية بقاعدة محلية. استخدم بيانات وهمية للاختبار. يعمل المساعد محليًا عبر Ollama؛ لا تدخل معلومات شخصية أو مالية. محاكاة كليك لا تجمع بيانات بنكية.</p>'
Topic 'ConditionsOfUse' 'Conditions of use' '<p>Educational demonstration only. Catalog references, prices, stock and generated illustrations are for demonstration. Vehicle compatibility is not certified. Do not use this store to select or purchase parts for actual installation. CliQ is simulated and no money should be transferred.</p>' 'شروط الاستخدام' '<p>هذا متجر تعليمي فقط. الرموز والأسعار والمخزون والصور المولدة للعرض. توافق السيارات غير معتمد؛ لا تعتمد عليه لاختيار قطع للتركيب الفعلي. كليك محاكاة ولا ينبغي تحويل أموال.</p>'
Setting 'storeinformationsettings.facebooklink' ''
Setting 'storeinformationsettings.twitterlink' ''
Setting 'storeinformationsettings.youtubelink' ''
Setting 'storeinformationsettings.instagramlink' ''


foreach($p in $catalog.products){
$madarProductId=[int](Query 'SELECT Id FROM Product WHERE Sku=@sku' @{sku=$p.sku}).Rows[0][0]
$pic=Query 'SELECT PictureId FROM Product_Picture_Mapping WHERE ProductId=@id' @{id=$madarProductId}
if($pic.Rows.Count){
$pictureId=[int]$pic.Rows[0][0]
$bytes=[IO.File]::ReadAllBytes((Join-Path $ProjectRoot ('store-data/images/'+$p.sku+'.png')))
$null=Query 'UPDATE PictureBinary SET BinaryData=@bytes WHERE PictureId=@id; UPDATE Picture SET IsNew=1 WHERE Id=@id' @{bytes=$bytes;id=$pictureId}
}
if(!$pic.Rows.Count){
$pictureId=InsertRow 'Picture' @{MimeType='image/png';SeoFilename=$p.sku.ToLowerInvariant();AltAttribute=($p.name+' — educational illustration');TitleAttribute=$p.name;IsNew=1}
$bytes=[IO.File]::ReadAllBytes((Join-Path $ProjectRoot ('store-data/images/'+$p.sku+'.png')))
$null=InsertRow 'PictureBinary' @{PictureId=$pictureId;BinaryData=$bytes}
$null=InsertRow 'Product_Picture_Mapping' @{ProductId=$madarProductId;PictureId=$pictureId;DisplayOrder=0}
}
}
$null=Query 'UPDATE c SET PictureId=(SELECT TOP 1 pm.PictureId FROM Product_Category_Mapping pc JOIN Product_Picture_Mapping pm ON pm.ProductId=pc.ProductId WHERE pc.CategoryId=c.Id ORDER BY pc.DisplayOrder) FROM Category c WHERE c.PictureId=0'

$transaction.Commit()
Write-Output 'Madar identity, currency and four bilingual categories configured.'
} catch { $transaction.Rollback(); throw } finally {$connection.Close()}

