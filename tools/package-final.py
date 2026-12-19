from pathlib import Path
import zipfile,os
root=Path(__file__).resolve().parent.parent
out=root.parent.parent/'outputs'
archive=out/'MadarAuto-source.zip'
tmp=out/'MadarAuto-source.clean.zip'
def include(p):
 r=p.relative_to(root); s=r.as_posix(); parts=set(r.parts)
 if parts.intersection({'.git','.playwright-cli','.vs','bin','obj','TestResults','node_modules','__pycache__','logs','.idea','.playwright-mcp','.claude','.impeccable','delivery-assets'}): return False
 if s.startswith('src/Build/src/'): return False
 if s.startswith('src/Presentation/Nop.Web/App_Data/'):
  sub=s.split('App_Data/',1)[1]
  if sub.startswith(('Gmail/','DataProtectionKeys/','TempUploads/','Localization/')): return False
  if sub=='appsettings.json': return False
 # generated caches: pictures live in the database and bundles are rebuilt on first request
 if s.startswith('src/Presentation/Nop.Web/wwwroot/images/thumbs/') and p.suffix.lower() in {'.jpeg','.jpg','.png','.webp','.gif'}: return False
 if s.startswith('src/Presentation/Nop.Web/wwwroot/bundles/') and p.suffix.lower()=='.cache': return False
 # unretouched photo originals (makers' logos visible): re-download them from the links in store-data/photos.json
 if s.startswith('store-data/photos-src/') and not (s == 'store-data/photos-src/crops.json' or s.startswith('store-data/photos-src/clean/') or s.startswith('store-data/photos-src/clean-1000/')): return False
 # local-only reference media (Cartier Roadster): no publication rights, never packaged
 if '/Content/reference-local/' in '/'+s or p.suffix.lower() in {'.vseq','.mp4','.glb','.ktx2'}: return False
 if p.suffix.lower() in {'.bak','.mdf','.ldf','.log','.pdb','.user','.suo','.pyc'}: return False
 if p.name.startswith('.env'): return False
 if 'appsettings' in p.name.lower() and p.suffix=='.json' and p.name!='appsettings.Madar.example.json': return False
 return True
files=[p for p in root.rglob('*') if p.is_file() and include(p)]
with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED) as z:
 for p in files:z.write(p,'MadarAuto/'+p.relative_to(root).as_posix())
with zipfile.ZipFile(tmp) as z:
 assert z.testzip() is None
 assert 'MadarAuto/src/Libraries/Nop.Services/Installation/IInstallationService.cs' in z.namelist()
 assert not any('reference-local' in n or n.lower().endswith(('.vseq','.mp4','.glb','.ktx2')) for n in z.namelist()), 'reference media in package'
 # the publishable viewer code and its MIT/Apache decoders stay in
 assert 'MadarAuto/src/Presentation/Nop.Web/Themes/Madar/Content/vendor/three-r187/addons/libs/draco/draco_decoder.wasm' in z.namelist()
 assert 'Payments.PayPalCommerce' in z.read('MadarAuto/src/Presentation/Nop.Web/App_Data/plugins.json').decode('utf-8-sig')
os.replace(tmp,archive)
print('Clean source package verified:',len(files),'files')
