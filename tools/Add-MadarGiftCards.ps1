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
$c=Query "SELECT Id FROM Category WHERE Name='Gift Cards'"
if($c.Rows.Count){$category=[int]$c.Rows[0][0]}else{$category=InsertRow 'Category' @{Name='Gift Cards';CategoryTemplateId=1;Published=1;IncludeInTopMenu=1;DisplayOrder=10;PageSize=12;AllowCustomersToSelectPageSize=1;PageSizeOptions='12,24,48'}}
Localize 'Category' $category 'Name' 'بطاقات الهدايا';Slug 'Category' $category 'gift-cards'
foreach($amount in @(25,50,100)){
$sku='MAD-GIFT-'+$amount
$existing=Query 'SELECT Id FROM Product WHERE Sku=@sku' @{sku=$sku}
if($existing.Rows.Count){$id=[int]$existing.Rows[0][0]}else{
$source=(Query 'SELECT TOP 1 * FROM Product WHERE IsGiftCard=0 AND Published=1 AND Deleted=0 ORDER BY Id').Rows[0];$v=@{}
foreach($col in $source.Table.Columns){if($col.ColumnName -ne 'Id'){$v[$col.ColumnName]=$source[$col.ColumnName]}}
$v.Name='Madar Gift Card - '+$amount+' JOD';$v.Sku=$sku;$v.IsGiftCard=$true;$v.GiftCardTypeId=0;$v.OverriddenGiftCardAmount=[decimal]$amount;$v.Price=[decimal]$amount;$v.OldPrice=0;$v.IsShipEnabled=$false;$v.IsTaxExempt=$true;$v.ManageInventoryMethodId=0;$v.ShowOnHomepage=$false;$v.DisplayOrder=100+$amount;$v.DisableBuyButton=$false;$v.DisableWishlistButton=$false;$v.CustomerEntersPrice=$false;$v.MarkAsNew=$false;$v.FullDescription='<p>A digital Madar gift card. Enter the recipient details and a personal message. Educational store: CliQ and PayPal Sandbox only. Cards are issued inactive and require administrator approval before redemption. No real funds or guaranteed email delivery.</p>';$v.ShortDescription='A thoughtful gift, with room to choose. Digital gift card worth '+$amount+' JOD. Educational demonstration only.';$v.MetaTitle=$v.Name;$v.MetaDescription=$v.ShortDescription;$v.CreatedOnUtc=[DateTime]::UtcNow;$v.UpdatedOnUtc=[DateTime]::UtcNow;$id=InsertRow 'Product' $v
}
Localize 'Product' $id 'Name' ('بطاقة هدايا مدار - '+$amount+' دينار')
Localize 'Product' $id 'ShortDescription' ('هدية تترك له حرية الاختيار. بطاقة رقمية بقيمة '+$amount+' دينار. للعرض التعليمي فقط.')
Localize 'Product' $id 'FullDescription' '<p>أدخل بيانات المستلم ورسالتك. المتجر تعليمي والدفع عبر كليك وPayPal Sandbox فقط. تصدر البطاقة غير مفعلة وتحتاج موافقة الإدارة قبل استخدامها. لا أموال حقيقية، وإرسال البريد يحتاج إعداد خدمة البريد.</p>'
Slug 'Product' $id ('madar-gift-card-'+$amount)
$null=Query 'IF NOT EXISTS(SELECT 1 FROM Product_Category_Mapping WHERE ProductId=@id AND CategoryId=@cat) INSERT INTO Product_Category_Mapping(ProductId,CategoryId,IsFeaturedProduct,DisplayOrder) VALUES(@id,@cat,0,@sort)' @{id=$id;cat=$category;sort=$amount}
if(!(Query 'SELECT PictureId FROM Product_Picture_Mapping WHERE ProductId=@id' @{id=$id}).Rows.Count){
$pic=InsertRow 'Picture' @{MimeType='image/png';SeoFilename=('madar-gift-card-'+$amount);AltAttribute=('Madar '+$amount+' JOD digital gift card');TitleAttribute='Madar Gift Card';IsNew=1}
$null=InsertRow 'PictureBinary' @{PictureId=$pic;BinaryData=[IO.File]::ReadAllBytes((Join-Path $ProjectRoot ('store-data/gift-cards/'+$amount+'.png')))}
$null=InsertRow 'Product_Picture_Mapping' @{ProductId=$id;PictureId=$pic;DisplayOrder=0}
}
}
Setting 'shoppingcartsettings.showgiftcardbox' 'True'
Setting 'producteditorsettings.isgiftcard' 'True'
Setting 'customersettings.allowcustomerstocheckgiftcardbalance' 'True'
Setting 'ordersettings.deactivategiftcardsaftercancellingorder' 'True'
Setting 'ordersettings.deactivategiftcardsafterdeletingorder' 'True'
$transaction.Commit();Write-Output 'Three digital gift cards installed; cart redemption enabled.'
}catch{$transaction.Rollback();throw}finally{$connection.Dispose()}
