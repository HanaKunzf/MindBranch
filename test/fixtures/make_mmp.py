"""Vyrobí syntetický test/fixtures/ukazka.mmp ve stejné struktuře jako MindManager 2002 (v4.6):
serializace MFC – třídy TopicC/ItemC, centrální téma v hlavičce za 32 FF 33, text za bajtem 0x33, počet potomků jako WORD po 0xFF před prvním potomkem,
odkaz za bajtem 0x32, poznámka buď prostá (se značkou ~`!@#…TeCfMt), nebo zlib za „dule\\x0f\\0\\0\\0“.
Obsah je vymyšlený (bez dat uživatelů). Spuštění: python3 test/fixtures/make_mmp.py"""
import zlib, struct, os
MARK=b'~`!@#$%^&*()-+|=-TeCfMt'
def cs(t):
    b=t.encode('cp1250') if isinstance(t,str) else t
    return (bytes([len(b)]) if len(b)<255 else b'\xff'+struct.pack('<H',len(b)))+b
out=bytearray(b'\x32'+cs('Výlety a plány')+b'\x1b\x89\xfa4\n'+cs('v4.6.171')+b'\x00'*40)
# centrální téma: CString za 32 FF 33 v hlavičce dokumentu (ne jako TopicC); počet hlavních témat jako WORD po FF před prvním TopicC
out+=b'\x20\x00\x32\xff\x33'+cs('Moje cesty')+b'\x00'*24+b'\x0aTaskModule\x0f\x00\x00\x00\xff'+struct.pack('<H',2)
seen={}
def topic(cls, text, kids=(), link=None, note=None, znote=None):
    global out
    if cls not in seen:
        idx=len(seen)*2+1; seen[cls]=idx
        out+=b'\xff\xff'+bytes([2 if cls=='TopicC' else 1,0,len(cls),0])+cls.encode()
    else:
        out+=bytes([seen[cls],0x80])
    out+=b'\x33'+cs(text)+b'\x00\xff\xff\xff\xff\x00'+b'\x00'*12
    if link: out+=b'\x00\x00\x32'+cs(link)+b'\x00'*6
    if note: out+=b'\x32\xc9\x09\x00\x00\x00\x00\x00\x00'+note.encode('cp1250')+b'\x15\r\n'+MARK+b'\r\n@'+b'\x00'*20
    if znote:
        raw=znote.encode('cp1250')+b'\x15\r\n'+MARK+b'\r\nJ'+b'\x00'*30; c=zlib.compress(raw)
        out+=b'\x32'+struct.pack('<IIIII',len(raw),len(c)+20,1,len(raw),len(c)+8)+b'dule\x0f\x00\x00\x00'+c+b'\x00'*4
    out+=b'\x01\x01\x00\x00\x00\x00\x04\x00\x00\x00\x00'
    if kids:
        out+=b'\x00\xff'+struct.pack('<H',len(kids))
        for k in kids: k()
        out+=b'\x32\xff'
    else:
        out+=b'\xff\x00\x00\x32\x01\x00\x00\x32\xff'
T=lambda *a,**k:(lambda:topic('ItemC',*a,**k))
topic('TopicC','Cestovani',kids=[
    T('Rybníky Slověnice – Hůrky'),
    T('Havaj',znote='Letenka v akci za 11 tis. Kč\x15\r\nUbytování na místě, auto z půjčovny.',kids=[
        T('Letenky',kids=[T('Http://example.cz/akce-letenky',link='http://example.cz/akce-letenky')]),
        T('Https://www.example.org/havaj-tipy',link='https://www.example.org/havaj-tipy'),
    ]),
    T('Kemp u moře',note='Z Arles asi 30 km k moři.'),
])
topic('TopicC','PLÁN',kids=[T('Květen – Skotsko'),T('Září – Chorvatsko')])
# plovoucí téma (TopicC) až po vyčerpání hlavních témat centrálního tématu
topic('TopicC','Nápady na později')
open(os.path.join(os.path.dirname(__file__),'ukazka.mmp'),'wb').write(out)
print(len(out),'B')
