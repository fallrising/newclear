"""Build the original 5x7 pixel numerals used only by hero metrics."""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

patterns={
'0':['01110','11011','11011','11011','11011','11011','01110'],
'1':['00110','01110','00110','00110','00110','00110','01111'],
'2':['01110','11011','00011','00110','01100','11000','11111'],
'3':['11110','00011','00011','01110','00011','00011','11110'],
'4':['00011','00111','01111','11011','11111','00011','00011'],
'5':['11111','11000','11000','11110','00011','00011','11110'],
'6':['01111','11000','11000','11110','11011','11011','01110'],
'7':['11111','00011','00110','00110','01100','01100','01100'],
'8':['01110','11011','11011','01110','11011','11011','01110'],
'9':['01110','11011','11011','01111','00011','00011','11110'],
'.':['00000','00000','00000','00000','00000','00110','00110'],
'%':['11001','11001','00010','00100','01000','10011','10011'],
'+':['00000','00100','00100','11111','00100','00100','00000'],
'-':['00000','00000','00000','11111','00000','00000','00000'],
':':['00000','00110','00110','00000','00110','00110','00000'],
}
order=['.notdef','space']+[f'uni{ord(c):04X}' for c in patterns]
font=FontBuilder(1000,isTTF=True)
font.setupGlyphOrder(order)
glyphs={};metrics={}
for name in order:
 pen=TTGlyphPen(None)
 if name not in ('.notdef','space'):
  c=chr(int(name[3:],16))
  for row,line in enumerate(patterns[c]):
   for column,value in enumerate(line):
    if value=='1':
     x=column*115+20;y=(6-row)*115
     pen.moveTo((x,y));pen.lineTo((x+112,y));pen.lineTo((x+112,y+112));pen.lineTo((x,y+112));pen.closePath()
 glyphs[name]=pen.glyph();metrics[name]=(645,20)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=900,descent=-100)
font.setupCharacterMap({32:'space',**{ord(c):f'uni{ord(c):04X}' for c in patterns}})
font.setupNameTable({'familyName':'Study Pixels','styleName':'Regular','uniqueFontIdentifier':'StudyPixels Original 1.0','fullName':'Study Pixels Regular','psName':'StudyPixels-Regular','version':'Version 1.0'})
font.setupOS2(sTypoAscender=900,sTypoDescender=-100,usWinAscent=900,usWinDescent=100)
font.setupPost()
font.font.flavor='woff'
out=Path(__file__).resolve().parents[1]/'web/assets/study-pixels.woff'
out.parent.mkdir(parents=True,exist_ok=True)
font.save(out)
print(f'Built original font: {out.stat().st_size} bytes')
