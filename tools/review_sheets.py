"""Reproduce the additional sheet previews and registered first-floor furniture plans."""
from pathlib import Path
import pypdfium2 as pdf
from pypdfium2 import raw

root=Path(__file__).resolve().parents[1]
document=pdf.PdfDocument(str(next(root.parent.glob('РД*.pdf'))))
pages=[10,12,17,19,20,34,43,44,52,53,54,55,58,64,65,66,67,68,69,70,71,72,73,74,80,81,86,87,88,89,90,91,92,93,94,102,103,104,105]
missing=[n for n in range(1,len(document)+1) if not (root/'assets'/'sheets'/f'{n:02}.webp').exists()]
import sys
reference_pages=(47,53,69,70,72,85,104,111)
selection=[int(arg) for arg in sys.argv[1:]]
for n in sorted(set(selection or pages+missing+[14,15,16]+list(reference_pages))):
    page=document[n-1]
    width,height=page.get_size()
    scale=1800/width
    image=page.render(scale=scale).to_pil().convert('RGB')
    if n in pages or n in missing:
        image.save(root/'assets'/'sheets'/f'{n:02}.webp',quality=78,method=4)
    if n in (14,15,16):
        area=tuple(round(k*image.width/1200) for k in (95,62,578,704))
        image.crop(area).save(root/'assets'/'overlays'/f'furniture{n}.webp',quality=88)
    if n in reference_pages:
        boxes=[o.get_bounds() for o in page.get_objects(filter=[raw.FPDF_PAGEOBJ_IMAGE]) if o.get_px_size()[0]>300]
        x0=min(b[0] for b in boxes); x1=max(b[2] for b in boxes)
        y0=min(b[1] for b in boxes); y1=max(b[3] for b in boxes)
        photo=image.crop(tuple(round(k*scale) for k in (x0,height-y1,x1,height-y0)))
        photo.thumbnail((1100,840))
        photo.save(root/'assets'/'references'/f'{n}.jpg',quality=88)
