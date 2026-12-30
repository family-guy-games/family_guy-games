"""Package actual generated artwork. Only matte cleanup, crop, resize and mirror."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent

def font(size):
    return ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', size)

def trim(image):
    return image.crop(image.getchannel('A').getbbox())

def place(canvas, image, box):
    part = trim(image)
    part.thumbnail((box[2]-box[0], box[3]-box[1]), Image.Resampling.LANCZOS)
    canvas.alpha_composite(part, (box[0]+(box[2]-box[0]-part.width)//2, box[3]-part.height))

keyed = Image.open(ROOT/'keyed.png').convert('RGBA')
assert keyed.size == (1536, 1024)
alpha = keyed.getchannel('A').point(lambda a: 0 if a <= 16 else a)
keyed.putalpha(alpha)
bbox = alpha.getbbox()
assert bbox and 0 < bbox[0] < bbox[2] < keyed.width and 0 < bbox[1] < bbox[3] < keyed.height
keyed.save(ROOT/'rush-left.png')
right = ImageOps.mirror(keyed)
right.save(ROOT/'rush-right.png')
assert ImageOps.mirror(Image.open(ROOT/'rush-right.png')).tobytes() == keyed.tobytes()
crop = keyed.crop(bbox)
cropped = Image.new('RGBA', (crop.width+48, crop.height+48))
cropped.alpha_composite(crop, (24,24))
cropped.save(ROOT/'rush-left-trimmed.png')
idle = Image.open(ROOT/'reference-v4-pose-1.png').convert('RGBA')

for name,bg,fg,muted in [('dark','#20182e','#fff0da','#c8b5d5'),('light','#f2ede3','#30243b','#685b74')]:
    page = Image.new('RGBA',(1800,1160),bg)
    d = ImageDraw.Draw(page)
    d.text((54,24),'纯爱雏鸡 · V5 新增冲锋姿态',font=font(42),fill=fg)
    d.text((54,88),'旗杆沿冲锋方向前指 · 保留 V4 发型、花束与丘比特旗帜',font=font(26),fill=muted)
    panels=[(idle,(42,180,400,716),'原 V4 · 持旗待机'),(keyed,(440,180,1070,716),'新增 · 向左冲锋'),(right,(1110,180,1740,716),'镜像检查 · 向右冲锋')]
    for asset,box,label in panels:
        d.text((box[0],140),label,font=font(26),fill=fg)
        place(page,asset,box)
    d.line((54,762,1746,762),fill=muted,width=1)
    d.text((54,790),'缩小可读性检查',font=font(27),fill=fg)
    place(page,keyed,(70,850,430,1070))
    place(page,right,(510,850,870,1070))
    d.text((970,867),'专用奔跑姿态：前倾、迈步、横向持旗',font=font(25),fill=fg)
    d.text((970,917),'同一张原图镜像支持左右方向',font=font(25),fill=muted)
    d.text((970,967),'静态素材预览，尚未替换游戏内冲锋帧',font=font(25),fill=muted)
    page.convert('RGB').save(ROOT/f'preview-{name}.png')

hist = alpha.histogram()
bright_green = sum(1 for r,g,b,a in keyed.get_flattened_data() if a>16 and g>180 and g-max(r,b)>32)
assert hist[0]>0 and hist[255]>0 and bright_green==0
manifest={
 'issue':'XIONGJI-139',
 'version':'V5 dedicated charge pose',
 'status':'new pose awaiting user acceptance; not integrated',
 'tool':'imagegen CLI image_gen.py edit',
 'model':'gpt-image-2','quality':'high','size':'1536x1024',
 'prompts':['prompt.txt (initial edit, verbatim)','prompt-refine.txt (flag attachment correction, verbatim)'],
 'selected_generation':'generated-refined.png',
 'discarded_generation':{'file':'generated.png','reason':'flag cloth attachment to the horizontal pole was unclear'},
 'source_attachment':'01a2c160-dc52-7b08-bb44-86786cd2b499',
 'inputs':[
   {'file':'reference-v4-pose-1.png','role':'approved character identity / edit target'},
   {'file':'reference-v4-pose-2.png','role':'approved waving pose / identity support'},
   {'file':'reference-fringe.png','role':'actual Boss style reference'},
   {'file':'reference-fury.png','role':'actual Boss style reference'}],
 'refinement_inputs':['generated.png','reference-v4-pose-1.png','reference-fringe.png','reference-fury.png'],
 'postprocess':{'background':'#00ff00 chroma key; not native generated transparency','tool':'remove_chroma_key.py','soft_matte':True,'transparent_threshold':24,'opaque_threshold':180,'despill':True,'alpha_noise_floor':16,'painting':'none','right_pose':'horizontal mirror of the left pose'},
 'validation':{'size':keyed.size,'mode':keyed.mode,'visible_bbox':bbox,'transparent_pixels':hist[0],'opaque_pixels':hist[255],'partial_alpha_pixels':sum(hist[1:255]),'visible_bright_green_pixels':bright_green,'clear_margins':True,'right_pose_mirror_exact':True,'game_tests':'not run; no gameplay or runtime changes'},
 'outputs':['generated-refined.png','rush-left.png','rush-right.png','rush-left-trimmed.png','preview-dark.png','preview-light.png'],
 'files':{}
}
for p in sorted(ROOT.iterdir()):
    if p.is_file() and p.name not in {'manifest.json'} and p.suffix not in {'.zip'}:
        manifest['files'][p.name]={'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
(ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with ZipFile(ROOT/'XIONGJI-139-rush-v5-review.zip','w',ZIP_DEFLATED) as z:
    for p in sorted(ROOT.iterdir()):
        if p.is_file() and p.suffix!='.zip':
            z.write(p,p.name)
print(json.dumps(manifest['validation'],ensure_ascii=False,indent=2))
